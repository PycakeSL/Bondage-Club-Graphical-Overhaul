// ==UserScript==
// @name         Bondage Club Graphics+
// @namespace    https://www.bondageprojects.com/
// @version      0.3.0
// @description  Room lighting, shadows, reflections, shiny materials, gentle movement and atmosphere for Bondage Club.
// @match        https://bondageprojects.elementfx.com/*
// @match        https://www.bondageprojects.elementfx.com/*
// @match        https://bondageprojects.com/*
// @match        https://www.bondageprojects.com/*
// @match        https://bondageeurope.com/*
// @match        https://www.bondageeurope.com/*
// @match        https://bondage-europe.com/*
// @match        https://www.bondage-europe.com/*
// @match        https://bondage-asia.com/*
// @match        https://www.bondage-asia.com/*
// @homepageURL  https://github.com/PycakeSL/Bondage-Club-Graphics-Plus
// @supportURL   https://github.com/PycakeSL/Bondage-Club-Graphics-Plus/issues
// @downloadURL  https://github.com/PycakeSL/Bondage-Club-Graphics-Plus/raw/main/dist/bondage-club-graphics-plus.user.js
// @license      GPL-3.0-only
// @run-at       document-end
// @grant        none
// ==/UserScript==
// Copyright (C) 2026 PycakeSL. Free software under the GNU General Public License,
// version 3, without any warranty: https://www.gnu.org/licenses/gpl-3.0.html
// Made from the files in src/ by tools/build.mjs: change those, not this one.

(function() {

// package.json
	var version = "0.3.0";
	var homepage = "https://github.com/PycakeSL/Bondage-Club-Graphics-Plus";

// src/core/canvases.js
	const spare = [];
	/** An empty canvas. One that already has the right size is by far the cheapest. */
	function takeCanvas(width, height) {
		const fits = spare.findIndex((canvas) => canvas.width === width && canvas.height === height);
		const canvas = fits < 0 ? spare.shift() : spare.splice(fits, 1)[0];
		return Object.assign(canvas ?? document.createElement("canvas"), {
			width,
			height
		});
	}
	function giveBack(canvas) {
		if (canvas && spare.length < 30 && !spare.includes(canvas)) spare.push(canvas);
	}

// src/core/maths.js
	const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
	const smooth = (low, high, v) => {
		const t = clamp((v - low) / (high - low), 0, 1);
		return t * t * (3 - 2 * t);
	};
	const luma = (c) => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
	/** Screen brightness (0 to 255) as an amount of light. */
	const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
	/** What is behind the comma. */
	const part = (v) => v - Math.floor(v);
	/** A number from 0 to 1 that looks random, but is always the same for the same `i`. */
	const chance = (i, salt) => part(Math.sin(i * 127.1 + salt * 311.7) * 43758.5453);

// src/settings.js
	const STORE = "BCGPlus";
	/** Where they were while the plugin was called BC Room Light. */
	const OLD_STORE = "BCRoomLight";
	/** The names on the buttons, and how strong each one is. */
	const STRENGTHS = [
		["Soft", .55],
		["Normal", 1],
		["Strong", 1.35]
	];
	/** Every part of the plugin, in the order of the settings page. */
	const PARTS = [
		["light", "Light characters like the room they are in"],
		["shadows", "Shadows on the floor"],
		["reflect", "Reflections in wet and polished floors"],
		["shine", "Shine on leather, latex and metal"],
		["depth", "Small shadows between clothes"],
		["motion", "Breathing, swaying and soft changes"],
		["air", "Lamp glow, dust, rain and snow"],
		["soft", "Slightly blurred background"],
		["sharp", "Sharper characters"]
	];
	/** Sliders on the settings page: what they set, from where to where, and what is usual. */
	const SLIDERS = [{
		name: "breath",
		text: "How deep people breathe",
		low: 0,
		high: 150,
		step: 5,
		usual: 60,
		unit: "%"
	}, {
		name: "pace",
		text: "Breaths per minute",
		low: 3,
		high: 20,
		step: 1,
		usual: 9,
		unit: ""
	}];
	const settings = { strength: 1 };
	for (const { name, usual } of SLIDERS) settings[name] = usual;
	for (const [name] of PARTS) settings[name] = true;
	settings.motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
	try {
		const saved = JSON.parse(localStorage.getItem(STORE) ?? localStorage.getItem(OLD_STORE) ?? "{}");
		for (const [name] of PARTS) if (typeof saved[name] === "boolean") settings[name] = saved[name];
		for (const { name, low, high } of SLIDERS) if (Number.isFinite(saved[name])) settings[name] = clamp(saved[name], low, high);
		if (STRENGTHS[saved.strength]) settings.strength = saved.strength;
	} catch {}
	const save = () => localStorage.setItem(STORE, JSON.stringify(settings));
	/** The chosen strength as a number; 1 is normal. */
	const strength = () => STRENGTHS[settings.strength][1];

// src/shaders/person.frag
	var person_default$1 = "#version 300 es\n// Lights one character. The drawings are flat, so their roundness is guessed from\n// their outline: near an edge the surface turns away from us, towards that edge.\nprecision highp float;\nuniform sampler2D tex, surface; // surface: red is gloss, green is metal, blue is shade\nuniform vec2 px;\nuniform vec3 top, bottom, key;\nuniform vec2 toLight;\nuniform float level, power, amount, flip, shine, depth, crisp, blurred;\nin vec2 uv; out vec4 result;\n\nvec2 outward(float radius, float lod) {\n	vec2 sum = vec2(0.0);\n	for (int i = 0; i < 12; i++) {\n		float angle = float(i) * 0.5235988;\n		vec2 d = vec2(cos(angle), sin(angle));\n		sum -= d * textureLod(tex, uv + d * radius * px, lod).a;\n	}\n	return sum / 3.0;\n}\n\nfloat brightness(vec2 at, float lod) { return dot(textureLod(tex, at, lod).rgb, vec3(0.2126, 0.7152, 0.0722)); }\n\n// Which way the surface of a shiny thing faces: its own outline gives the big\n// round shape, and the painted folds (brighter means facing us) the small one.\nvec3 facing(vec2 broad) {\n	vec2 piece = vec2(0.0);\n	for (int i = 0; i < 8; i++) {\n		float angle = float(i) * 0.7853982;\n		vec2 d = vec2(cos(angle), sin(angle));\n		vec2 m = textureLod(surface, uv + d * 13.0 * px, 3.0).rg;\n		piece -= d * max(m.r, m.g);\n	}\n	vec2 dx = vec2(3.0 * px.x, 0.0), dy = vec2(0.0, 3.0 * px.y);\n	vec2 fold = vec2(brightness(uv - dx, 1.5) - brightness(uv + dx, 1.5), brightness(uv - dy, 1.5) - brightness(uv + dy, 1.5));\n	fold /= brightness(uv, 3.0) + 0.22;\n	vec2 tilt = broad * 0.62 + piece * 0.12 + clamp(fold, -1.0, 1.0) * 0.3;\n	tilt *= min(1.0, 0.96 / max(length(tilt), 0.001));\n	return vec3(tilt, sqrt(1.0 - dot(tilt, tilt)));\n}\n\nvoid main() {\n	vec4 c = texture(tex, uv);\n	if (c.a < 0.004) { result = vec4(0.0); return; }\n	vec3 flat_ = c.rgb / c.a;\n	if (crisp > 0.0) {\n		vec4 around = textureLod(tex, uv, blurred);\n		flat_ += clamp((flat_ - around.rgb / max(around.a, 0.01)) * crisp, -0.1, 0.1) * smoothstep(0.6, 1.0, around.a);\n	}\n	vec3 base = pow(clamp(flat_, 0.0, 1.0), vec3(2.2));\n\n	vec2 broad = outward(30.0, 4.0);\n	float form = clamp(dot(broad, toLight), -1.0, 1.0);\n	float across = clamp((uv.x - 0.5) * 3.2, -1.0, 1.0) * toLight.x;\n	float side = clamp(form * 0.8 + across * 0.6, -1.0, 1.0);\n	float rim = smoothstep(0.25, 0.95, dot(outward(7.0, 2.0), toLight));\n\n	float down = mix(uv.y, 1.0 - uv.y, flip);\n	vec3 ambient = mix(top, bottom, smoothstep(0.35, 1.0, down)) * (1.0 - 0.5 * power);\n	vec3 direct = key * power * 1.15 * pow(0.5 + 0.5 * side, 1.5);\n	vec3 light = (ambient + direct) * level * mix(1.06, 0.82, smoothstep(0.4, 1.0, down));\n	light = mix(vec3(1.0), light, amount);\n	vec3 lit = base * max(light, vec3(0.0));\n	lit += key * rim * power * amount * (0.07 + 0.8 * base) * (0.4 + 0.6 * level);\n\n	vec3 clothes = texture(surface, uv).rgb;\n	// Shade under a collar or a skirt: darker, and deeper in colour than grey would be.\n	float shade = min(clothes.b * depth, 1.0);\n	lit *= mix(1.0, 0.5, shade) * pow(max(base, vec3(0.03)), vec3(0.24 * shade));\n\n	vec2 material = clothes.rg * shine;\n	if (max(material.r, material.g) > 0.02) {\n		vec3 n = facing(broad);\n		float latex = smoothstep(0.55, 0.95, material.r), leather = material.r * (1.0 - latex);\n		vec3 toEye = vec3(0.0, 0.0, 1.0);\n		vec3 lamp = normalize(vec3(toLight * 0.85, 0.7) + toEye);\n		vec3 window = normalize(vec3(-toLight.x * 0.95, toLight.y * 0.5, 0.45) + toEye); // a weaker reflection opposite\n		float a = max(dot(n, lamp), 0.0), b = max(dot(n, window), 0.0);\n		vec3 glint = key * (0.4 + 0.6 * power) * (0.35 + 0.65 * level);\n		vec3 sky = top * (0.3 + 0.7 * level);\n		// Highlights the artist painted get brighter, so the shine follows the drawing.\n		float here = brightness(uv, 0.5), nearby = brightness(uv, 4.0);\n		float painted = smoothstep(0.05, 0.7, (here - nearby) / (nearby + 0.12));\n		// The outermost edge turns away too fast to catch anything.\n		float inside = 1.0 - smoothstep(0.75, 1.0, length(broad));\n\n		lit = mix(lit, lit * 0.88, latex); // glossy things are darker where nothing reflects\n		lit += glint * latex * (inside * (pow(a, 90.0) * 0.5 + pow(a, 24.0) * 0.05) + painted * (0.15 + 0.5 * a * a));\n		lit += glint * leather * (inside * pow(a, 30.0) * (0.03 + 0.5 * base) + painted * 0.22 * a);\n		lit += sky * latex * inside * pow(b, 60.0) * 0.14;\n\n		// Metal mirrors the room: bright from above, dark from below, in its own colour.\n		float upward = mix(-n.y, n.y, flip);\n		vec3 mirror = mix(bottom * 0.35, top * 1.5, smoothstep(-0.25, 0.4, upward)) * (0.3 + 0.7 * level);\n		vec3 metal = lit * 0.55 + (base + 0.04) * mirror * 0.75 + glint * (0.3 + 0.7 * base) * pow(a, 45.0) * 1.1;\n		lit = mix(lit, metal, material.g);\n	}\n\n	result = vec4(pow(clamp(lit, 0.0, 1.0), vec3(1.0 / 2.2)) * c.a, c.a);\n}\n";

// src/shaders/person.vert
	var person_default = "#version 300 es\nin vec2 p; out vec2 uv;\nvoid main() { uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }\n";

// src/people/painter.js
	const canvas = document.createElement("canvas");
	let gl = null, where = null, pictures = null;
	/** Starts the graphics card part. Without it nobody is lit, and the rest still works. */
	function start$1() {
		gl = canvas.getContext("webgl2", {
			premultipliedAlpha: true,
			antialias: false,
			depth: false
		});
		if (!gl) return;
		const program = gl.createProgram();
		for (const [type, source] of [[gl.VERTEX_SHADER, person_default], [gl.FRAGMENT_SHADER, person_default$1]]) {
			const shader = gl.createShader(type);
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			gl.attachShader(program, shader);
		}
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			console.error("BCG+: the lighting could not start.", gl.getProgramInfoLog(program));
			gl = null;
			return;
		}
		gl.useProgram(program);
		where = Object.fromEntries([
			"px",
			"top",
			"bottom",
			"key",
			"toLight",
			"level",
			"power",
			"amount",
			"flip",
			"shine",
			"depth",
			"crisp",
			"blurred",
			"tex",
			"surface"
		].map((n) => [n, gl.getUniformLocation(program, n)]));
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
			0,
			0,
			1,
			0,
			0,
			1,
			1,
			1
		]), gl.STATIC_DRAW);
		const p = gl.getAttribLocation(program, "p");
		gl.enableVertexAttribArray(p);
		gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
		pictures = ["tex", "surface"].map((name, unit) => {
			const texture = gl.createTexture();
			gl.activeTexture(gl.TEXTURE0 + unit);
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
			gl.uniform1i(where[name], unit);
			return gl.TEXTURE0 + unit;
		});
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
	}
	function startPainter() {
		canvas.addEventListener("webglcontextlost", (event) => {
			event.preventDefault();
			gl = null;
		});
		canvas.addEventListener("webglcontextrestored", start$1);
		start$1();
	}
	/**
	* Draws `source` into `target`: lit by `light`, with the `surface` of their clothes.
	* @param {{amount: number, shine: number, depth: number, crisp: number, zoom: number, flipped: boolean}} how
	* @returns {boolean} whether it worked
	*/
	function paint(source, target, surface, light, toLight, { amount, shine, depth, crisp, zoom, flipped }) {
		if (!gl || gl.isContextLost()) return false;
		const { width, height } = source;
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		gl.viewport(0, 0, width, height);
		for (const [unit, picture] of [[pictures[0], source], [pictures[1], surface]]) {
			if (!picture) continue;
			gl.activeTexture(unit);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
			gl.generateMipmap(gl.TEXTURE_2D);
		}
		gl.uniform2f(where.px, 1 / width, 1 / height);
		gl.uniform3fv(where.top, light.top);
		gl.uniform3fv(where.bottom, light.bottom);
		gl.uniform3fv(where.key, light.key.colour);
		gl.uniform2fv(where.toLight, toLight);
		gl.uniform1f(where.level, .3 + .76 * smooth(0, .62, Math.sqrt(light.level)));
		gl.uniform1f(where.power, light.key.strength);
		gl.uniform1f(where.amount, amount);
		gl.uniform1f(where.flip, flipped ? 1 : 0);
		gl.uniform1f(where.shine, surface ? shine : 0);
		gl.uniform1f(where.depth, surface ? depth : 0);
		gl.uniform1f(where.crisp, crisp);
		gl.uniform1f(where.blurred, 1.2 + Math.log2(1 / clamp(zoom, .25, 1)));
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		target.width = width;
		target.height = height;
		target.getContext("2d").drawImage(canvas, 0, 0);
		return true;
	}

// src/people/record.js
/**
	* What we made for each character, thrown away when the game redraws them.
	* `lit`       their picture in the light of the room, for each picture the game has of them
	* `shadow`    their outline as a shadow (people/shadows.js)
	* `layers`    the clothes the game drew, in order
	* `surface`   the map of what shines and what is in the shade (people/surface.js)
	* `look`      what they wear, `since` when, and when it was last `measured`
	* `shown`     what was drawn last, and where
	* `fade`      the picture that is fading out (people/movement.js)
	*/
	const newRecord = () => ({
		lit: /* @__PURE__ */ new Map(),
		shadow: void 0,
		layers: [],
		surface: null,
		look: "",
		since: 0,
		measured: 0,
		shown: null,
		fade: null
	});
	const records = /* @__PURE__ */ new WeakMap();
	function recordOf(C) {
		let record = records.get(C);
		if (!record) records.set(C, record = newRecord());
		return record;
	}
	/** The record if there is one, without making it. */
	const knownRecordOf = (C) => records.get(C);
	const forget = (C) => records.delete(C);

// src/people/depth.js
	const SIZE = .5;
	const SOFTER = .16;
	/** Paint and faces: drawn on somebody, so nothing lies between it and the skin. */
	const PAINTED = /^(Blush|BodyMarkings|FaceMarkings|EyeShadow|Eyes2?|Eyebrows|Mouth|Nipples|Pussy|Fluids|FacialHair|Decals)$/;
	/** Pieces of one body: a shadow between them would look like a seam. */
	const BODY = /^(Arms(Left|Right)|Body(Upper|Lower|Style)|HairBack|TailStraps|Wings|Emoticon)$/;
	/** Forearms and hands. The game draws them before the clothes, which have a hole for them. */
	const HANDS = /^(Hands(Left|Right)|Gloves)$/;
	/** Clothes that go behind hands folded in front of them. */
	const BEHIND_HANDS = /^(Cloth(Lower|Outer|Accessory)?|Suit(Lower)?|Corset|Bra|Panties|Necklace)$/;
	const TIGHT = /^(Suit|SuitLower|Bra|Panties|Socks(Left|Right)?|Garters|Corset|Shoes)$/;
	/**
	* How a piece throws a shadow on what is under it: how far down, and how dark.
	* @param {string} group the game's name for the place it is worn, such as Cloth
	* @returns {null | {far: number, dark: number}} null when it lies flat on what is below
	*/
	function castOf(group) {
		if (PAINTED.test(group)) return null;
		if (BODY.test(group)) return {
			far: 0,
			dark: 0
		};
		if (TIGHT.test(group)) return {
			far: 5,
			dark: .55
		};
		if (group === "Head") return {
			far: 15,
			dark: 1
		};
		return {
			far: 12,
			dark: 1
		};
	}
	/** Puts the pictures of one piece together that the game draws right after each other. */
	function piecesOf(layers) {
		const pieces = [];
		for (const layer of layers) {
			const last = pieces.at(-1);
			if (layer.clear) pieces.push({ clear: layer.clear });
			else if (last?.group === layer.group && last.name === layer.name) last.layers.push(layer);
			else pieces.push({
				group: layer.group,
				name: layer.name,
				layers: [layer]
			});
		}
		return pieces;
	}
	/** The part of a sheet that pictures cover, as x, y, width and height, with room for the shadow. */
	function areaOf(pictures, w, h) {
		let [left, top, right, bottom] = [
			w,
			h,
			0,
			0
		];
		for (const { image, x, y, options } of pictures) {
			if (options.Rotation) return [
				0,
				0,
				w,
				h
			];
			left = Math.min(left, x * SIZE);
			top = Math.min(top, y * SIZE);
			right = Math.max(right, (x + (options.Width ?? image.width)) * SIZE);
			bottom = Math.max(bottom, (y + (options.Height ?? image.height)) * SIZE);
		}
		const room = 2 / SOFTER;
		const x = clamp(left - room, 0, w), y = clamp(top - room, 0, h);
		return [
			x,
			y,
			clamp(right + room, x, w) - x,
			clamp(bottom + room, y, h) - y
		];
	}
	/** Draws the pictures of a piece onto a sheet of the given size, or takes their shape out of it. */
	function stamp(sheet, size, pictures, BlendingMode = "source-over") {
		sheet.setTransform(size, 0, 0, size, 0, 0);
		for (const { image, x, y, options } of pictures) {
			if (options.BlendingMode && options.BlendingMode !== "source-over") continue;
			DrawImageEx(image, sheet, x, y, {
				...options,
				HexColor: void 0,
				BlendingMode
			});
		}
		sheet.setTransform(1, 0, 0, 1, 0, 0);
	}
	/**
	* Where clothes throw shadows on what is under them, as a black picture. Made the way the
	* game stacks the clothes: every piece leaves a shadow, and hides the shadows under itself.
	* @param {boolean} flipped somebody hangs upside down, so down is up in their picture
	*/
	function drawDepth(layers, width, height, flipped) {
		const w = Math.ceil(width * SIZE), h = Math.ceil(height * SIZE);
		const sheet = (part = 1) => takeCanvas(Math.ceil(w * part), Math.ceil(h * part)).getContext("2d");
		const shade = sheet(), hands = sheet(), soft = sheet(SOFTER);
		soft.imageSmoothingQuality = "medium";
		let holding = false;
		/** Lays the shadow on the soft sheet over what is there. Only `area` holds any. */
		const laySoft = ([x, y, wide, high], { far, dark }) => {
			const small = [
				x,
				y,
				wide,
				high
			].map((v) => v * SOFTER);
			shade.globalAlpha = dark;
			shade.drawImage(soft.canvas, ...small, x, y + (flipped ? -far : far) * SIZE, wide, high);
			shade.globalAlpha = 1;
		};
		const clearSoft = () => soft.clearRect(0, 0, soft.canvas.width, soft.canvas.height);
		const layHands = () => {
			if (!holding) return;
			holding = false;
			clearSoft();
			soft.drawImage(hands.canvas, 0, 0, w * SOFTER, h * SOFTER);
			laySoft([
				0,
				0,
				w,
				h
			], castOf("HandsLeft"));
			shade.globalCompositeOperation = "destination-out";
			shade.drawImage(hands.canvas, 0, 0);
			shade.globalCompositeOperation = "source-over";
		};
		for (const { clear, group, layers: pictures } of piecesOf(layers)) {
			if (clear) {
				for (const each of [shade, hands]) each.clearRect(...clear.map((v) => v * SIZE));
				continue;
			}
			const cast = castOf(group);
			if (!cast) continue;
			if (HANDS.test(group)) {
				stamp(hands, SIZE, pictures);
				holding = true;
				continue;
			}
			if (!BEHIND_HANDS.test(group)) layHands();
			if (cast.dark) {
				clearSoft();
				stamp(soft, SIZE * SOFTER, pictures);
				laySoft(areaOf(pictures, w, h), cast);
			}
			stamp(shade, SIZE, pictures, "destination-out");
			if (holding) stamp(hands, SIZE, pictures, "destination-out");
		}
		layHands();
		giveBack(hands.canvas);
		giveBack(soft.canvas);
		return shade;
	}

// src/people/materials.js
	const METAL_PART = /metal|steel|chain|buckle|(^|[^tp])ring|stud|lock|zip|rivet|bell|screw|spike|hook|clasp/i;
	const METAL = /steel|metal|chain|shackle|iron|handcuff|armou?r/i;
	const LATEX = /latex|rubber|pvc|vinyl|shiny|catsuit/i;
	const LEATHER = /leather|boot|heel|pump|loafer|harness|belt/i;
	const DULL = /sock|sneaker|slipper|sandal|snow|wool|fur|sheer|lace|cotton/i;
	/**
	* How much a piece of clothing shines: its gloss, and how far it is metal.
	* @param {string} name the game's name for it, such as LeatherCuffs
	* @param {string[]} parts what the picture shows of it, such as Buckle
	* @param {string[]} tags what the game says it is made of
	*/
	function materialFrom(name, parts, tags) {
		const said = tags.filter((tag) => [
			"Latex",
			"Leather",
			"Metal"
		].includes(tag));
		const is = (tag, pattern) => said.length ? said.includes(tag) : pattern.test(name);
		const latex = is("Latex", LATEX), leather = is("Leather", LEATHER), metal = is("Metal", METAL);
		if (parts.some((part) => METAL_PART.test(part)) || metal && !latex && !leather) return {
			gloss: 0,
			metal: 1
		};
		if (DULL.test(name)) return {
			gloss: 0,
			metal: 0
		};
		return {
			gloss: latex ? 1 : leather ? .5 : 0,
			metal: 0
		};
	}
	/**
	* Where gloss and metal show, as pictures with the colour they get in the map. Made the way
	* the game stacks the clothes, so a dull thing over a shiny one hides it.
	*/
	function drawMaterials(layers, width, height) {
		const first = layers.findIndex(({ material }) => material && (material.gloss || material.metal));
		if (first < 0) return [];
		const sheet = () => takeCanvas(width, height).getContext("2d");
		const sheets = {
			gloss: sheet(),
			metal: sheet()
		};
		for (const { image, x, y, options, clear, material } of layers.slice(first)) for (const kind in sheets) {
			const map = sheets[kind];
			if (clear) {
				map.clearRect(...clear);
				continue;
			}
			if (options.BlendingMode && options.BlendingMode !== "source-over") continue;
			const plain = {
				...options,
				HexColor: void 0
			};
			DrawImageEx(image, map, x, y, {
				...plain,
				BlendingMode: "destination-out"
			});
			if (material[kind]) DrawImageEx(image, map, x, y, {
				...plain,
				Alpha: (options.Alpha ?? 1) * material[kind]
			});
		}
		return [["#F00", sheets.gloss], ["#0F0", sheets.metal]];
	}

// src/people/surface.js
	const known = /* @__PURE__ */ new Map();
	/** What a clothes picture shows: where it is worn, its name, and what it is made of. */
	function pieceOf(C, url) {
		let piece = known.get(url);
		if (piece) return piece;
		const path = url.split("/");
		const [name, ...parts] = path.at(-1).replace(/\.png$/i, "").split("_");
		const group = path[2] === "Override" ? path[4] : path[2];
		const asset = AssetGet(C.AssetFamily, group, name) ?? C.Appearance.find((item) => item.Asset.Name === name)?.Asset;
		piece = {
			group,
			name,
			material: asset && !asset.Group.Name.startsWith("Hair") ? materialFrom(name, parts, asset.Fetish ?? []) : {
				gloss: 0,
				metal: 0
			}
		};
		known.set(url, piece);
		return piece;
	}
	/**
	* A map of somebody's clothes for the painter, or null when it would be empty: red is
	* gloss, green is metal, and blue is the shadow that lies on them.
	*/
	function surfaceOf(C, flipped = false) {
		const record = recordOf(C);
		const key = `${settings.shine}|${settings.depth && (flipped ? "up" : "down")}`;
		if (record.surface?.key === key) return record.surface.canvas;
		giveBack(record.surface?.canvas);
		const { width, height } = C.Canvas;
		const layers = record.layers.map((layer) => layer.url ? {
			...layer,
			...pieceOf(C, layer.url),
			image: DrawGetImage(layer.url)
		} : layer).filter((layer) => layer.clear || layer.image);
		const sheets = settings.shine ? drawMaterials(layers, width, height) : [];
		if (settings.depth) sheets.push(["#00F", drawDepth(layers, width, height, flipped)]);
		let canvas = null;
		if (sheets.length) {
			const all = takeCanvas(width, height).getContext("2d");
			all.fillRect(0, 0, width, height);
			all.globalCompositeOperation = "lighter";
			for (const [colour, sheet] of sheets) {
				sheet.globalCompositeOperation = "source-in";
				sheet.fillStyle = colour;
				sheet.fillRect(0, 0, width, height);
				all.drawImage(sheet.canvas, 0, 0, width, height);
				giveBack(sheet.canvas);
			}
			canvas = all.canvas;
		}
		record.surface = {
			key,
			canvas
		};
		return canvas;
	}

// src/people/lit.js
	function litCanvas(C, source, light, screenX, zoom, flipped) {
		const across = Math.round(clamp((screenX.light - screenX.person) / screenX.width * 1.8, -1, 1) * 4) / 4;
		const step = Math.round(clamp(zoom, .25, 1) * 8) / 8;
		const key = `${light.id}|${across}|${settings.strength}|${flipped}|${settings.light}|${settings.shine}|${settings.depth}|${settings.sharp && step}`;
		const record = recordOf(C);
		let done = record.lit.get(source);
		if (done?.key === key) return done.canvas;
		done ??= { canvas: takeCanvas(source.width, source.height) };
		const up = -.55;
		const length = Math.hypot(across, up) * (flipped ? -1 : 1);
		try {
			const power = strength();
			const how = {
				amount: settings.light ? power : 0,
				shine: settings.shine ? power : 0,
				depth: settings.depth ? power : 0,
				crisp: settings.sharp ? .55 : 0,
				zoom: step,
				flipped
			};
			if (!paint(source, done.canvas, surfaceOf(C, flipped), light, [across / length, up / length], how)) return null;
		} catch {
			return null;
		}
		done.key = key;
		record.lit.set(source, done);
		return done.canvas;
	}
	/** Somebody's picture in the light of the room, or as the game made it when nothing changes. */
	function pictureOf({ C, x, width, flipped }, source, { light, lightX, bounds }) {
		if (!(settings.light || settings.shine || settings.depth || settings.sharp)) return source;
		return litCanvas(C, source, light, {
			light: lightX,
			person: x + width / 2,
			width: bounds.w
		}, width / source.width, flipped) ?? source;
	}

// src/people/shadows.js
	const SMALL = 4;
	const outline = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
	/** The outline of a character as a soft shadow, and where it touches the ground. */
	function shadowOf(C) {
		const record = recordOf(C);
		if (record.shadow !== void 0) return record.shadow;
		const width = Math.ceil(C.Canvas.width / SMALL), height = Math.ceil(C.Canvas.height / SMALL);
		const ctx = outline;
		ctx.canvas.width = width;
		ctx.canvas.height = height;
		ctx.drawImage(C.Canvas, 0, 0, width, height);
		let alpha;
		try {
			alpha = ctx.getImageData(0, 0, width, height).data;
		} catch {
			return record.shadow = null;
		}
		const solid = (x, y) => alpha[(y * width + x) * 4 + 3] > 110;
		const rowUsed = (y) => {
			for (let x = 0; x < width; x++) if (solid(x, y)) return true;
			return false;
		};
		let low = height - 1, high = 0;
		while (low > 0 && !rowUsed(low)) low--;
		while (high < low && !rowUsed(high)) high++;
		if (low <= high) return record.shadow = null;
		const touches = [];
		const band = Math.max(high, low - 9);
		for (let x = 0, from = -1; x <= width; x++) {
			let on = false;
			for (let y = band; x < width && y <= low && !on; y++) on = solid(x, y);
			if (on && from < 0) from = x;
			if (!on && from >= 0) {
				if (x - from > 2) touches.push([from * SMALL, x * SMALL]);
				from = -1;
			}
		}
		if (!touches.length) return record.shadow = null;
		const soft = takeCanvas(width, height).getContext("2d");
		soft.filter = "blur(2.5px)";
		soft.drawImage(ctx.canvas, 0, 0);
		soft.filter = "none";
		soft.globalCompositeOperation = "source-in";
		const fade = soft.createLinearGradient(0, high, 0, low);
		fade.addColorStop(0, "rgba(0,0,0,0)");
		fade.addColorStop(.55, "rgba(0,0,0,0.45)");
		fade.addColorStop(1, "rgba(0,0,0,1)");
		soft.fillStyle = fade;
		soft.fillRect(0, 0, width, height);
		return record.shadow = {
			canvas: soft.canvas,
			low: (low + 1) * SMALL,
			high: high * SMALL,
			touches
		};
	}
	/** One soft round spot, stretched into every contact shadow. */
	const spot = (function() {
		const ctx = Object.assign(document.createElement("canvas"), {
			width: 64,
			height: 64
		}).getContext("2d");
		const round = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
		round.addColorStop(0, "rgba(0,0,0,1)");
		round.addColorStop(.45, "rgba(0,0,0,0.6)");
		round.addColorStop(1, "rgba(0,0,0,0)");
		ctx.fillStyle = round;
		ctx.fillRect(0, 0, 64, 64);
		return ctx.canvas;
	})();
	function drawSpot(x, y, width, height, alpha) {
		MainCanvas.globalAlpha = clamp(alpha, 0, 1);
		MainCanvas.drawImage(spot, x - width / 2, y - height / 2, width, height);
	}
	/** How far somebody's lowest point is above the floor, as a part of the picture's height. */
	function lowestOf(shadow, { y, height, from, rows, flipped }) {
		const lowest = flipped ? y + height - (shadow.high - from) / rows * height : y + (shadow.low - from) / rows * height;
		const floor = y + height * .965;
		const raised = (floor - lowest) / height;
		return {
			lowest,
			floor,
			raised,
			hanging: flipped || raised > .06
		};
	}
	/** @param {{C: object, x: number, y: number, width: number, height: number, from: number, rows: number, flipped: boolean}} place */
	function drawShadow(place, scene) {
		const { C, x, width } = place;
		const shadow = C.Canvas && shadowOf(C);
		if (!shadow) return;
		const power = strength();
		const scale = width / C.Canvas.width;
		const { lowest, floor, raised, hanging } = lowestOf(shadow, place);
		if (hanging) {
			drawSpot(x + width / 2, floor, width * .6, width * .13, (.4 - clamp(raised, 0, .5) * .4) * power);
			return;
		}
		const { touches } = shadow;
		const left = touches[0][0], right = touches.at(-1)[1];
		const middle = (left + right) / 2;
		const ground = lowest - 6 * scale;
		const away = -clamp((scene.lightX - (x + width / 2)) / scene.bounds.w * 1.8, -1, 1) * .75;
		MainCanvas.save();
		MainCanvas.globalAlpha = clamp((.2 + .4 * scene.light.key.strength) * power, 0, .8);
		MainCanvas.transform(1, 0, -away, .24, x + middle * scale, ground);
		MainCanvas.drawImage(shadow.canvas, -middle * scale, -shadow.low * scale, width, C.Canvas.height * scale);
		MainCanvas.restore();
		drawSpot(x + middle * scale, ground, (right - left + 130) * scale, 58 * scale, .5 * power);
		for (const [a, b] of touches) drawSpot(x + (a + b) / 2 * scale, ground + 2 * scale, (b - a + 34) * scale, 26 * scale, .85 * power);
		MainCanvas.globalAlpha = 1;
	}
	/**
	* Shadows belong under everybody, so they are drawn before the first person, from
	* the places of the frame before. That is a few hundredths of a second old.
	*/
	function drawShadows(places, scene) {
		const { x, y, w, h } = scene.bounds;
		MainCanvas.save();
		MainCanvas.beginPath();
		MainCanvas.rect(x, y, w, h);
		MainCanvas.clip();
		for (const place of places) drawShadow(place, scene);
		MainCanvas.restore();
	}

// src/people/movement.js
	const FADE = 320;
	const mixer = document.createElement("canvas").getContext("2d");
	/** What somebody wears and how they stand, to tell a change from an animation. */
	const lookOf = (C) => C.Appearance.map((item) => `${item.Asset.Group.Name}/${item.Asset.Name}/${item.Color}/${JSON.stringify(item.Property?.TypeRecord ?? "")}`).join() + JSON.stringify(C.PoseMapping ?? "");
	/** Keeps the picture that is about to be replaced, to fade it out. */
	function keepPicture(C) {
		const record = knownRecordOf(C);
		if (!settings.motion || !record?.shown || CurrentTime - record.shown.time > 500) return null;
		if (record.fade && CurrentTime - record.fade.start < FADE) return record.fade;
		const { place } = record.shown;
		let { canvas } = record.shown;
		if (canvas === C.Canvas || canvas === C.CanvasBlink) {
			const copy = takeCanvas(canvas.width, canvas.height);
			copy.getContext("2d").drawImage(canvas, 0, 0);
			canvas = copy;
		}
		return {
			canvas,
			place,
			start: CurrentTime,
			look: record.look
		};
	}
	/** The old picture turning into the new one, `part` of the way. */
	function mixed(fade, canvas, place, part) {
		mixer.canvas.width = Math.ceil(place.width);
		mixer.canvas.height = Math.ceil(place.height);
		const { width, height } = mixer.canvas;
		const old = fade.place;
		mixer.imageSmoothingQuality = "high";
		mixer.globalAlpha = 1 - part;
		mixer.drawImage(fade.canvas, 0, old.from, fade.canvas.width, old.rows, (width - old.width) / 2, old.y - place.y, old.width, old.height);
		mixer.globalCompositeOperation = "lighter";
		mixer.globalAlpha = part;
		mixer.drawImage(canvas, 0, place.from, canvas.width, place.rows, 0, 0, width, height);
		return mixer.canvas;
	}
	/** Somebody in a cage or on a cross: the furniture is part of their picture. */
	const isHeldStill = (C) => C.IsEnclose() || C.IsMounted() || !!InventoryGet(C, "ItemDevices");
	const STILL = {
		breath: 0,
		sway: 0,
		tall: 0,
		hanging: false
	};
	let breathing = 0, breathedAt = 0;
	/** Counts on from the frame before, so that nobody jumps when the pace changes. */
	function breathsSoFar() {
		breathing += (CurrentTime - breathedAt) / 6e4 * settings.pace;
		breathedAt = CurrentTime;
		return breathing;
	}
	/** How somebody moves right now. Everybody has their own rhythm. */
	function motionOf(C, body, place) {
		const own = (C.MemberNumber ?? 0) * 2.399, now = CurrentTime / 1e3;
		const wave = breathsSoFar() * 2 * Math.PI + own;
		const lying = !!C.PoseMapping?.BodyFull;
		return {
			breath: settings.breath / 100 * Math.sin(wave + .35 * Math.sin(wave)),
			sway: lying ? 0 : Math.sin(now * .83 + own) * .7 + Math.sin(now * .47 + own * 1.7) * .5,
			tall: (body.low - body.high) / place.rows * place.height,
			hanging: lowestOf(body, place).hanging
		};
	}
	/** Draws a picture in thin strips that each move a little. */
	function drawStrips({ picture, first, count }, body, { breath, sway, tall, hanging }, place) {
		const { x, y, width, height, from, rows, flipped } = place;
		/** How far down the body a part of the picture is: 0 at the top, 1 at the feet. */
		const downBody = (v) => body ? clamp((from + v * rows - body.high) / (body.low - body.high), 0, 1) : 1;
		MainCanvas.save();
		if (flipped) MainCanvas.scale(-1, -1);
		const strips = clamp(Math.round(height / 28), 8, 36);
		const start = flipped ? -(y + height) : y, end = start + height;
		/** Where in the picture a height of the screen shows, from 0 to 1. The chest lifts what is above it. */
		const rowAt = (edge) => {
			const v = (edge - start) / height;
			return clamp(v + .0034 * tall * breath * (1 - smooth(.28, .62, downBody(v))) / height, 0, 1);
		};
		let top = start;
		for (let i = 0; i < strips; i++) {
			const bottom = i === strips - 1 ? end : Math.round(start + height * (i + 1) / strips);
			const a = rowAt(top), b = rowAt(bottom);
			const u = downBody((a + b) / 2);
			const loose = hanging && !flipped ? u : 1 - u;
			const shift = sway * tall * (hanging ? .008 : .0036) * loose ** 1.4;
			const wide = width * (1 + .009 * breath * Math.exp(-(((u - .3) / .12) ** 2)));
			const left = (flipped ? -(x + width) : x) + (width - wide) / 2 + shift;
			if (bottom > top && b > a) MainCanvas.drawImage(picture, 0, first + a * count, picture.width, (b - a) * count, left, top, wide, bottom - top);
			top = bottom;
		}
		MainCanvas.restore();
	}
	/**
	* Draws somebody breathing, swaying and changing clothes softly.
	* @returns {boolean} false when there is nothing to move, so the game can draw them
	*/
	function drawMoving(C, canvas, place) {
		const record = recordOf(C);
		const body = shadowOf(C);
		const still = !body || isHeldStill(C);
		const part = record.fade ? (CurrentTime - record.fade.start) / FADE : 1;
		if (record.fade && (part >= 1 || part < 0 || record.fade.place.flipped !== place.flipped)) {
			giveBack(record.fade.canvas);
			record.fade = null;
		}
		if (still && !record.fade) return false;
		let source = {
			picture: canvas,
			first: place.from,
			count: place.rows
		};
		if (record.fade) {
			const picture = mixed(record.fade, canvas, place, smooth(0, 1, part));
			source = {
				picture,
				first: 0,
				count: picture.height
			};
		}
		drawStrips(source, body, still ? STILL : motionOf(C, body, place), place);
		return true;
	}

// src/people/rebuild.js
	const urls = (layers) => layers.map((layer) => layer.url ?? layer.clear).join();
	/**
	* The outline and the shine of animated clothes stay the same while the clothes do. The
	* first seconds do not count, because pictures may still be arriving, and now and then
	* we look again.
	*/
	function keepMeasured(record, old) {
		if (!(CurrentTime - record.since > 3e3 && old.measured > record.since + 2e3) || CurrentTime - old.measured >= 1e4) return;
		record.measured = old.measured;
		record.shadow = old.shadow;
		if (urls(old.layers) === urls(record.layers)) record.surface = old.surface;
	}
	/** The game is putting a character's picture together anew: start over, but waste nothing. */
	function rebuild(C, build) {
		const fade = keepPicture(C), old = knownRecordOf(C);
		forget(C);
		const result = build();
		const record = recordOf(C);
		record.look = lookOf(C);
		record.since = old?.look === record.look ? old.since : CurrentTime;
		record.measured = CurrentTime;
		if (fade && !(C.HasScriptedAssets && fade.look === record.look)) record.fade = fade;
		if (C.HasScriptedAssets) keepMeasured(record, old);
		const inUse = [
			record.fade?.canvas,
			record.surface?.canvas,
			record.shadow?.canvas
		];
		const lit = [...old?.lit.values() ?? []].map((entry) => entry.canvas);
		for (const canvas of [
			old?.surface?.canvas,
			old?.shadow?.canvas,
			old?.fade?.canvas,
			fade?.canvas,
			...lit
		]) if (!inUse.includes(canvas)) giveBack(canvas);
		return result;
	}
	/** Passes the clothes on to the game's drawing code, and writes them down on the way. */
	function noteLayers(C, draw) {
		const layers = recordOf(C).layers = [];
		const image = (name) => (url, x, y, options) => {
			layers.push({
				url,
				x,
				y,
				options
			});
			return draw[name](url, x, y, options);
		};
		return {
			...draw,
			drawImage: image("drawImage"),
			drawImageColorize: image("drawImageColorize"),
			clearRect: (...clear) => {
				layers.push({ clear });
				return draw.clearRect(...clear);
			}
		};
	}

// src/people/reflections.js
	const ROW = 3;
	/** The game leaves little floor below the feet; squeezed like this, more of somebody fits in. */
	const SQUEEZE = .55;
	const mirror = document.createElement("canvas").getContext("2d");
	/** Somebody upside down below their own feet, fading out towards us. */
	function drawReflection(place, scene) {
		const { C, x, y, width, height, from, rows, flipped } = place;
		const body = C.Canvas && !flipped && shadowOf(C);
		if (!body) return;
		const { lowest, hanging } = lowestOf(body, place);
		const { bounds, floor } = scene;
		const line = lowest - .004 * height;
		const deep = bounds.y + bounds.h - line;
		if (hanging || deep < 2) return;
		const w = mirror.canvas.width = Math.ceil(width / 2), h = mirror.canvas.height = Math.ceil(deep / 2);
		mirror.setTransform(.5, 0, 0, -.5 * SQUEEZE, 0, (line - y) / 2 * SQUEEZE);
		mirror.drawImage(pictureOf(place, C.Canvas, scene), 0, from, C.Canvas.width, rows, 0, 0, width, height);
		mirror.setTransform(1, 0, 0, 1, 0, 0);
		const fade = mirror.createLinearGradient(0, 0, 0, height * .045);
		fade.addColorStop(0, "rgba(0,0,0,1)");
		fade.addColorStop(1, "rgba(0,0,0,0.15)");
		mirror.globalCompositeOperation = "destination-in";
		mirror.fillStyle = fade;
		mirror.fillRect(0, 0, w, h);
		MainCanvas.globalAlpha = clamp((floor.wet ? .75 : .6) * floor.shine * strength(), 0, .9);
		if (!floor.wet) {
			MainCanvas.drawImage(mirror.canvas, x, line, width, deep);
			return;
		}
		const now = settings.motion ? CurrentTime / 1e3 : 0;
		for (let row = 0; row < deep; row += ROW) {
			const shift = (Math.sin(row * .42 - now * 2.1) + .6 * Math.sin(row * .19 + now * 1.3 + x)) * clamp(row / 30, .15, 1) * width / 260;
			const high = Math.min(ROW, deep - row);
			MainCanvas.drawImage(mirror.canvas, 0, row / 2, w, high / 2, x + shift, line + row, width, high);
		}
	}
	/** People in wet and polished floors. Like shadows, from the places of the frame before. */
	function drawReflections(places, scene) {
		const { x, y, w, h } = scene.bounds;
		const { matte } = scene.floor;
		MainCanvas.save();
		MainCanvas.beginPath();
		if (matte) {
			MainCanvas.rect(x, y, clamp(matte[0] - x, 0, w), h);
			MainCanvas.rect(clamp(matte[1], x, x + w), y, clamp(x + w - matte[1], 0, w), h);
		} else MainCanvas.rect(x, y, w, h);
		MainCanvas.clip();
		for (const place of places) drawReflection(place, scene);
		MainCanvas.restore();
	}

// src/room/air.js
	const flake = (function() {
		const ctx = Object.assign(document.createElement("canvas"), {
			width: 32,
			height: 32
		}).getContext("2d");
		const round = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
		round.addColorStop(0, "rgba(255,255,255,1)");
		round.addColorStop(.4, "rgba(255,255,255,0.7)");
		round.addColorStop(1, "rgba(255,255,255,0)");
		ctx.fillStyle = round;
		ctx.fillRect(0, 0, 32, 32);
		return ctx.canvas;
	})();
	/** Dust, rain or snow. `near` is the layer in front of the people: fewer and fainter. */
	function drawAir({ bounds: { x, y, w, h }, light, lightX, air }, near) {
		if (!settings.air || !air.kind) return;
		const now = CurrentTime / 1e3, size = Math.min(w, h * 2) / 1e3, salt = near ? 7 : 1;
		const power = strength();
		MainCanvas.save();
		MainCanvas.beginPath();
		MainCanvas.rect(x, y, w, h);
		MainCanvas.clip();
		if (air.kind === "rain") {
			MainCanvas.beginPath();
			for (let i = 0; i < (near ? 26 : 80); i++) {
				const turn = now * ((near ? 2.3 : 1.7) + chance(i, salt) * .5) + chance(i, salt + 1);
				const length = (near ? 46 : 26) * size;
				const px = x + chance(i + Math.floor(turn) * 13, salt + 2) * w * 1.1 - part(turn) * 34 * size, py = y - length + part(turn) * (h + length);
				MainCanvas.moveTo(px, py);
				MainCanvas.lineTo(px - length * .09, py + length);
			}
			MainCanvas.strokeStyle = "#D4E0F0";
			MainCanvas.lineWidth = (near ? 1.8 : 1.2) * size;
			MainCanvas.globalAlpha = clamp((near ? .2 : .3) * power, 0, 1);
			MainCanvas.stroke();
		} else if (air.kind === "snow") for (let i = 0; i < (near ? 16 : 70); i++) {
			const turn = now * ((near ? .13 : .075) + chance(i, salt) * .05) + chance(i, salt + 1);
			const wide = ((near ? 8 : 4) + chance(i, salt + 3) * (near ? 7 : 5)) * size;
			const px = x + part(chance(i, salt + 2) + .02 * Math.sin(now * .9 + i)) * w;
			MainCanvas.globalAlpha = clamp((near ? .45 : .75) * power, 0, 1);
			MainCanvas.drawImage(flake, px - wide / 2, y - wide + part(turn) * (h + 2 * wide), wide, wide);
		}
		else {
			MainCanvas.globalCompositeOperation = "lighter";
			const lightY = y + light.key.y * h;
			for (let i = 0; i < (near ? 14 : 34); i++) {
				const px = x + part(chance(i, salt) + now * .004 * (chance(i, salt + 1) - .3) + .012 * Math.sin(now * .31 + i)) * w;
				const py = y + part(chance(i, salt + 2) - now * .005 * chance(i, salt + 3) + .01 * Math.sin(now * .23 + i * 2)) * h;
				const reach = Math.exp(-(((px - lightX) / (w * .55)) ** 2 + ((py - lightY) / (h * .6)) ** 2));
				const wide = ((near ? 5 : 3) + chance(i, salt + 4) * 3) * size;
				MainCanvas.globalAlpha = clamp((near ? .3 : .5) * reach * (.55 + .45 * Math.sin(now * .7 + i * 1.9)) * light.key.strength * power, 0, 1);
				MainCanvas.drawImage(flake, px - wide / 2, py - wide / 2, wide, wide);
			}
		}
		MainCanvas.restore();
	}
	/** What is in the air of a room picture. The game's own pictures say it in their names. */
	function airOf(url) {
		const name = /^Backgrounds\/(.+)\.jpg$/.exec(url)?.[1];
		const room = name && BackgroundsList.find((entry) => entry.Name === name);
		const outdoors = !!room?.Tag.includes(BackgroundsTagOutdoor);
		const kind = !room ? null : /^Rain/.test(name) ? "rain" : /^Snow|Winter/.test(name) ? "snow" : room.Tag.includes(BackgroundsTagIndoor) ? "dust" : null;
		return {
			known: !!room,
			outdoors,
			kind
		};
	}

// src/room/backdrop.js
	const extras = /* @__PURE__ */ new Map();
	/** A soft copy of the picture, and the glow of its lamps. Both are half size or less. */
	function extrasOf(url, image) {
		let made = extras.get(url);
		if (made) return made;
		made = {
			soft: null,
			glow: null,
			power: 1
		};
		try {
			const sheet = (width) => Object.assign(document.createElement("canvas"), {
				width,
				height: Math.round(width * image.height / image.width)
			}).getContext("2d");
			const soft = sheet(Math.min(1e3, image.width));
			soft.imageSmoothingQuality = "high";
			soft.drawImage(image, 0, 0, soft.canvas.width, soft.canvas.height);
			soft.filter = "blur(1px)";
			soft.drawImage(image, 0, 0, soft.canvas.width, soft.canvas.height);
			made.soft = soft.canvas;
			const small = sheet(320), { width, height } = small.canvas;
			small.drawImage(image, 0, 0, width, height);
			const pixels = small.getImageData(0, 0, width, height);
			let bright = 0;
			for (let i = 0; i < pixels.data.length; i += 4) {
				const l = luma([
					LINEAR[pixels.data[i]],
					LINEAR[pixels.data[i + 1]],
					LINEAR[pixels.data[i + 2]]
				]);
				const keep = smooth(.3, .75, l);
				bright += keep / (width * height);
				for (let k = 0; k < 3; k++) pixels.data[i + k] *= keep;
			}
			small.putImageData(pixels, 0, 0);
			const glow = sheet(320);
			glow.fillRect(0, 0, width, height);
			glow.globalCompositeOperation = "lighter";
			for (const [size, alpha] of [
				[4, .7],
				[12, .9],
				[30, .8]
			]) {
				glow.filter = `blur(${size}px)`;
				glow.globalAlpha = alpha;
				glow.drawImage(small.canvas, 0, 0);
			}
			made.glow = glow.canvas;
			made.power = clamp(.02 / Math.max(bright, .001), .12, 1);
		} catch {}
		if (extras.size > 12) extras.clear();
		extras.set(url, made);
		return made;
	}
	const veils = [];
	/** The soft picture as this room shows it. The floor people stand on stays sharp. */
	function veilOf(soft, image, bounds, from, to) {
		const key = [
			bounds.x,
			bounds.y,
			bounds.w,
			bounds.h,
			...from,
			...to
		].map(Math.round).join();
		let veil = veils.find((entry) => entry.key === key && entry.soft === soft);
		if (veil) return veil.canvas;
		veil = veils.length < 4 ? { canvas: document.createElement("canvas") } : veils.shift();
		veils.push(Object.assign(veil, {
			key,
			soft
		}));
		const ctx = veil.canvas.getContext("2d"), k = soft.width / image.width;
		const width = veil.canvas.width = Math.ceil(bounds.w / 2), height = veil.canvas.height = Math.ceil(bounds.h / 2);
		ctx.drawImage(soft, from[0] * k, from[1] * k, from[2] * k, from[3] * k, (to[0] - bounds.x) / 2, (to[1] - bounds.y) / 2, to[2] / 2, to[3] / 2);
		const fade = ctx.createLinearGradient(0, height * .68, 0, height * .94);
		fade.addColorStop(0, "#000");
		fade.addColorStop(1, "transparent");
		ctx.globalCompositeOperation = "destination-in";
		ctx.fillStyle = fade;
		ctx.fillRect(0, 0, width, height);
		return veil.canvas;
	}
	/** Goes right on top of the room picture, before the game darkens or tints it. */
	function drawBackdrop({ url, image, scene: { light, bounds, air }, from, to }) {
		const { soft, glow, power } = extrasOf(url, image);
		MainCanvas.save();
		if (settings.soft && soft && air.known) {
			const veil = veilOf(soft, image, bounds, from, to);
			MainCanvas.drawImage(veil, bounds.x, bounds.y, bounds.w, bounds.h);
		}
		if (settings.air && glow) {
			const now = CurrentTime / 1e3;
			const flicker = light.key.colour[0] > light.key.colour[2] * 1.25 && !air.outdoors ? .86 + .08 * Math.sin(now * 7.1) + .06 * Math.sin(now * 12.7 + 1) : 1;
			MainCanvas.beginPath();
			MainCanvas.rect(bounds.x, bounds.y, bounds.w, bounds.h);
			MainCanvas.clip();
			MainCanvas.globalCompositeOperation = "screen";
			MainCanvas.globalAlpha = clamp(.8 * power * flicker * light.key.strength * (1 - smooth(.12, .4, light.level)) * strength(), 0, 1);
			const k = glow.width / image.width;
			if (MainCanvas.globalAlpha > .01) MainCanvas.drawImage(glow, from[0] * k, from[1] * k, from[2] * k, from[3] * k, ...to);
		}
		MainCanvas.restore();
	}

// src/room/floors.js
/**
	* The game's rooms whose floor mirrors people, judged by eye.
	* `shine` how clearly, from 0 to 1
	* `wet`   the picture ripples
	* `matte` where a carpet, a rug or a grating lies at the front edge: from and to, as parts of
	*         the picture's width
	*/
	const FLOORS = {
		DystopianCity: {
			shine: 1,
			wet: true
		},
		RainyForestPathDay: {
			shine: .6,
			wet: true
		},
		RainyForstPathNight: {
			shine: .6,
			wet: true
		},
		RainyStreetDay: {
			shine: 1,
			wet: true
		},
		RainyStreetNight: {
			shine: 1,
			wet: true
		},
		AsylumEntrance: { shine: .6 },
		AsylumMeeting: { shine: .6 },
		BDSMRoomBlue: { shine: .4 },
		BDSMRoomPurple: { shine: .8 },
		Bedroom: { shine: .8 },
		Boudoir: {
			shine: .7,
			matte: [.3, .5]
		},
		BoutiqueMain: { shine: .7 },
		CollegeCafeteria: { shine: .5 },
		EgyptianExhibit: { shine: .6 },
		Gymnasium: { shine: .8 },
		HotelBedroom3: { shine: .5 },
		HouseInterior1: { shine: .5 },
		Kitchen1: { shine: .7 },
		LatexRoom: { shine: .8 },
		MainHall: {
			shine: .7,
			matte: [.385, .62]
		},
		MeetingRoom1: { shine: .7 },
		NightClub: { shine: .9 },
		Private: { shine: .8 },
		Restaurant1: { shine: .5 },
		SchoolHallway: { shine: .8 },
		SciFiCell: { shine: .8 },
		SciFiRed: {
			shine: .6,
			matte: [.5, .75]
		},
		SlipperyClassroom: { shine: 1 },
		SpaceCaptainBedroom: { shine: .7 },
		ThroneRoom: {
			shine: .5,
			matte: [.29, .51]
		},
		TiledBathroom: { shine: .5 }
	};
	/** The floor of a room picture, or null when it mirrors nobody. */
	function floorOf(url) {
		const name = /^Backgrounds\/(.+)\.jpg$/.exec(url)?.[1];
		return Object.hasOwn(FLOORS, name ?? "") ? FLOORS[name] : null;
	}

// src/room/analyse.js
/** The colour of `c` at brightness 1, softened so that nobody turns fully orange or blue. */
	function hue(c, amount) {
		const l = Math.max(luma(c), .004);
		const tint = c.map((v) => 1 + (clamp(v / l, .35, 1.9) - 1) * amount);
		const after = luma(tint);
		return tint.map((v) => v / after);
	}
	/**
	* Works out a room's light from a small copy of its picture.
	* @param {Uint8ClampedArray} data RGBA pixels
	*/
	function analyse(data, width, height) {
		const count = width * height;
		const lums = new Float32Array(count);
		const top = [
			0,
			0,
			0
		], bottom = [
			0,
			0,
			0
		];
		for (let i = 0; i < count; i++) {
			const c = [
				LINEAR[data[i * 4]],
				LINEAR[data[i * 4 + 1]],
				LINEAR[data[i * 4 + 2]]
			];
			lums[i] = luma(c);
			const half = i < count / 2 ? top : bottom;
			for (let k = 0; k < 3; k++) half[k] += c[k] / (count / 2);
		}
		const mean = (luma(top) + luma(bottom)) / 2;
		const sorted = Float32Array.from(lums).sort();
		const brightest = sorted.subarray(Math.floor(count * .96));
		const bright = brightest.reduce((sum, v) => sum + v, 0) / brightest.length;
		const threshold = sorted[Math.floor(count * .9)];
		let weight = 0, x = 0, y = 0;
		const colour = [
			0,
			0,
			0
		];
		for (let i = 0; i < count; i++) {
			if (lums[i] < threshold) continue;
			const w = lums[i] - threshold + 1e-4;
			weight += w;
			x += w * (i % width + .5) / width;
			y += w * (Math.floor(i / width) + .5) / height;
			for (let k = 0; k < 3; k++) colour[k] += w * LINEAR[data[i * 4 + k]];
		}
		return {
			level: mean,
			top: hue(top, .7),
			bottom: hue(bottom, .7),
			key: {
				x: x / weight,
				y: y / weight,
				colour: hue(colour.map((v) => v / weight), .9),
				strength: smooth(1.5, 6, bright / Math.max(mean, .004)) * .75 + .25
			}
		};
	}

// src/room/light.js
	const NEUTRAL = {
		id: "neutral",
		level: .2,
		top: [
			1,
			1,
			1
		],
		bottom: [
			1,
			1,
			1
		],
		key: {
			x: .35,
			y: .2,
			colour: [
				1,
				1,
				1
			],
			strength: .4
		}
	};
	const rooms = /* @__PURE__ */ new Map();
	/** A tiny copy is enough to tell where the light comes from. */
	const PROBE = {
		width: 48,
		height: 24
	};
	const probe = Object.assign(document.createElement("canvas"), PROBE).getContext("2d", { willReadFrequently: true });
	/** The light of a room picture, or null while the picture is still loading. */
	function lightOf(url, image, filter) {
		const id = `${url}|${filter ?? ""}`;
		const known = rooms.get(id);
		if (known) return known;
		if (!image?.width) return null;
		let light;
		try {
			const { width, height } = probe.canvas;
			probe.clearRect(0, 0, width, height);
			probe.drawImage(image, 0, 0, width, height);
			if (filter) {
				probe.fillStyle = filter;
				probe.fillRect(0, 0, width, height);
			}
			light = {
				...analyse(probe.getImageData(0, 0, width, height).data, width, height),
				id
			};
		} catch {
			probe.canvas.width = PROBE.width;
			light = NEUTRAL;
		}
		if (rooms.size > 60) rooms.clear();
		rooms.set(id, light);
		return light;
	}

// src/game/frame.js
	const nobody = () => ({
		where: "",
		rows: []
	});
	const frame = {
		/** The game is drawing a frame, not handling a click. */
		running: false,
		/** The room behind what is being drawn now, or null when nothing may change. */
		scene: null,
		/** The room picture, until the game has drawn it. */
		backdrop: null,
		/** The character the game is drawing now. */
		person: null,
		/** Our own settings page is showing its example. */
		preview: false,
		/** Who stood where in the last frame, for each room picture drawn. */
		standing: nobody(),
		/** The same, being collected in this frame. */
		arriving: nobody()
	};
	/** A frame starts without a room, so screens that draw none stay untouched. */
	function startFrame() {
		const where = `${CurrentScreen}|${CurrentCharacter?.MemberNumber ?? ""}`;
		Object.assign(frame, {
			running: true,
			scene: null,
			backdrop: null,
			standing: frame.arriving,
			arriving: {
				where,
				rows: []
			}
		});
	}
	function sceneAllowed(options) {
		if (Player.IsBlind() || CharacterGetDarkFactor(Player) < 1 || options?.blur > 0 || options?.tints?.length) return false;
		if (frame.preview) return true;
		if (CurrentCharacter && DialogMenuMode?.startsWith("color")) return false;
		return !DrawSkipVFX.evaluate(CurrentModule, CurrentScreen);
	}
	/**
	* The game is about to draw a room picture. Sets `frame.scene` when we may work on it.
	* @returns {object[]} the places of the people who stood in front of it in the last frame
	*/
	function enterScene(url, bounds, options) {
		frame.scene = null;
		if (!url || !PARTS.some(([name]) => settings[name]) || !sceneAllowed(options)) return [];
		const image = DrawGetImage(url);
		const filter = CurrentScreen === "ChatRoom" && ChatRoomIsCustomized() ? ChatRoomData?.Custom?.ImageFilter : void 0;
		const light = image && lightOf(url, image, filter);
		if (!light) return [];
		const whole = RectMakeRect(0, 0, image.width, image.height);
		const [from, to] = RectFitIntoRect(whole, bounds, options?.sizeMode ?? DrawingResizeMode.FillOriginalRatio);
		/** Where on the screen a place in the picture is, given as a part of its width. */
		const across = (part) => to[0] + (part * image.width - from[0]) / from[2] * to[2];
		const floor = floorOf(url);
		const { standing, arriving } = frame;
		const people = standing.where === arriving.where ? standing.rows[arriving.rows.length]?.people ?? [] : [];
		const inverted = !!options?.inverted;
		const lived = people.length > 0 && !inverted && CurrentModule !== "MiniGame";
		frame.scene = {
			light,
			lightX: across(light.key.x),
			floor: floor && {
				...floor,
				matte: floor.matte?.map(across)
			},
			air: airOf(url),
			bounds,
			inverted,
			lived
		};
		if (lived) frame.backdrop = {
			url,
			image,
			scene: frame.scene,
			from,
			to
		};
		return people;
	}

// src/game/hooks.js
	function DrawProcess(args, next) {
		startFrame();
		try {
			return next(args);
		} finally {
			frame.running = false;
		}
	}
	function DrawRoomBackground$1(args, next) {
		const people = enterScene(...args);
		const { scene } = frame;
		frame.arriving.rows.push({
			people: [],
			scene
		});
		let result;
		try {
			result = next(args);
		} finally {
			frame.backdrop = null;
		}
		if (!scene) return result;
		if (!scene.inverted) {
			if (settings.shadows) drawShadows(people, scene);
			if (settings.reflect && scene.floor) drawReflections(people, scene);
		}
		if (scene.lived) drawAir(scene, false);
		return result;
	}
	function DrawCharacter$1(args, next) {
		const before = frame.person;
		frame.person = frame.scene ? args[0] : null;
		try {
			return next(args);
		} finally {
			frame.person = before;
		}
	}
	/** Every picture passes here. Two kinds are ours: the room, and somebody's finished picture. */
	function DrawImageEx$1(args, next) {
		const [source, canvas] = args;
		if (canvas !== MainCanvas) return next(args);
		const { backdrop, person } = frame;
		if (backdrop && source === backdrop.url) {
			frame.backdrop = null;
			const result = next(args);
			drawBackdrop(backdrop);
			return result;
		}
		if (person && (source === person.Canvas || source === person.CanvasBlink)) return drawPerson(person, args, next);
		return next(args);
	}
	function drawPerson(C, args, next) {
		const [source, , x, y, options] = args;
		const { scene, arriving } = frame;
		const place = {
			C,
			x,
			y,
			width: options.Width,
			height: options.Height,
			from: options.SourcePos[1],
			rows: options.SourcePos[3],
			flipped: !!options.Invert
		};
		arriving.rows.at(-1)?.people.push(place);
		const canvas = pictureOf(place, source, scene);
		const smoothing = MainCanvas.imageSmoothingQuality;
		if (settings.sharp) MainCanvas.imageSmoothingQuality = "high";
		try {
			if (settings.motion) {
				recordOf(C).shown = {
					canvas,
					place,
					time: CurrentTime
				};
				if (drawMoving(C, canvas, place)) return true;
			}
			return next([canvas, ...args.slice(1)]);
		} finally {
			MainCanvas.imageSmoothingQuality = smoothing;
		}
	}
	/** What is in the air in front of people comes after the last of them. */
	function drawNearAir(rows, width = 1e400) {
		if (!frame.running) return;
		for (const { scene } of rows) if (scene?.lived) drawAir({
			...scene,
			bounds: {
				...scene.bounds,
				w: Math.min(scene.bounds.w, width)
			}
		}, true);
	}
	function ChatRoomCharacterViewLoopCharacters(args, next) {
		const before = frame.arriving.rows.length;
		const result = next(args);
		drawNearAir(frame.arriving.rows.slice(before));
		return result;
	}
	function DialogDraw(args, next) {
		const result = next(args);
		drawNearAir(frame.arriving.rows, 1e3);
		return result;
	}
	function CommonDrawAppearanceBuild([C, draw], next) {
		return next([C, noteLayers(C, draw)]);
	}
	function CharacterAppearanceBuildCanvas(args, next) {
		return rebuild(args[0], () => next(args));
	}
	const HOOKS = {
		DrawProcess,
		DrawRoomBackground: DrawRoomBackground$1,
		DrawCharacter: DrawCharacter$1,
		DrawImageEx: DrawImageEx$1,
		ChatRoomCharacterViewLoopCharacters,
		DialogDraw,
		CommonDrawAppearanceBuild,
		CharacterAppearanceBuildCanvas
	};
	function installHooks(mod) {
		for (const name in HOOKS) mod.hookFunction(name, 0, HOOKS[name]);
	}

// src/game/settings-page.js
	const EXIT = [
		1815,
		75,
		90,
		90
	];
	const checkbox = (i) => [
		150,
		155 + i * 58,
		48,
		48
	];
	const sliderY = (i) => 708 + i * 58;
	const strengthButton = (i) => [
		600 + i * 170,
		814,
		150,
		56
	];
	const idOf = ({ name }) => `bcg-plus-${name}`;
	function placeSliders() {
		SLIDERS.forEach((slider, i) => {
			ElementSetPosition(idOf(slider), 600, sliderY(i) - 12);
			ElementSetSize(idOf(slider), 360, 44);
		});
	}
	/** The player on a wet street, where every part has something to show. */
	function drawPreview() {
		frame.preview = true;
		try {
			DrawRoomBackground("Backgrounds/RainyStreetNight.jpg", RectMakeRect(1190, 200, 540, 740));
			DrawCharacter(Player, 1275, 205, .74, { drawName: false });
			if (frame.scene?.lived) drawAir(frame.scene, true);
		} finally {
			frame.preview = false;
			frame.scene = null;
		}
	}
	const settingsPage = {
		Identifier: "BCGPlus",
		ButtonText: "BCG+",
		Image: "Icons/Light.png",
		load() {
			for (const slider of SLIDERS) {
				const { name, low, high, step } = slider;
				const input = ElementCreateRangeInput(idOf(slider), settings[name], low, high, step);
				input.addEventListener("input", () => {
					settings[name] = Number(input.value);
					save();
				});
			}
			placeSliders();
		},
		resize: placeSliders,
		run() {
			const align = MainCanvas.textAlign;
			MainCanvas.textAlign = "left";
			DrawText("- Bondage Club Graphics+ -", 150, 115, "Black", "Gray");
			PARTS.forEach(([name, text], i) => {
				const [x, y, w, h] = checkbox(i);
				DrawText(text, x + 75, y + h / 2 + 1, "Black", "Gray");
				DrawButton(x, y, w, h, "", "White", settings[name] ? "Icons/Checked.png" : "");
			});
			SLIDERS.forEach(({ name, text, unit }, i) => {
				DrawText(text, 150, sliderY(i), settings.motion ? "Black" : "Gray", "Gray");
				DrawText(`${settings[name]}${unit}`, 985, sliderY(i), "Black", "Gray");
			});
			DrawText("Strength", 150, 842, "Black", "Gray");
			DrawText("Only you see this. Blindfolds stay as dark as they were.", 150, 915, "Black", "Gray");
			MainCanvas.textAlign = "center";
			STRENGTHS.forEach(([text], i) => DrawButton(...strengthButton(i), text, i === settings.strength ? "#8FD0F0" : "White"));
			DrawButton(...EXIT, "", "White", "Icons/Exit.png");
			drawPreview();
			MainCanvas.textAlign = align;
		},
		click() {
			if (MouseIn(...EXIT)) {
				PreferenceSubscreenExtensionsExit();
				return;
			}
			PARTS.forEach(([name], i) => {
				if (MouseIn(...checkbox(i))) settings[name] = !settings[name];
			});
			STRENGTHS.forEach((_, i) => {
				if (MouseIn(...strengthButton(i))) settings.strength = i;
			});
			save();
		},
		exit() {
			save();
		},
		unload() {
			for (const slider of SLIDERS) ElementRemove(idOf(slider));
		}
	};

// src/main.js
	function start() {
		startPainter();
		installHooks(bcModSdk.registerMod({
			name: "BCG+",
			fullName: "Bondage Club Graphics+",
			version,
			repository: homepage
		}));
		PreferenceRegisterExtensionSetting(settingsPage);
		globalThis.BCGPlus = Object.freeze({
			version,
			settings,
			surfaceOf
		});
	}
	if (typeof bcModSdk !== "undefined" && typeof DrawRoomBackground === "function") start();

})();