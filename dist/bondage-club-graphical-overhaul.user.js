// ==UserScript==
// @name         Bondage Club Graphical Overhaul
// @namespace    https://www.bondageprojects.com/
// @version      0.6.1
// @description  Room lighting, shadows, reflections, shiny materials, gentle movement, atmosphere and a new look for all screens of Bondage Club.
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
// @homepageURL  https://github.com/PycakeSL/Bondage-Club-Graphical-Overhaul
// @supportURL   https://github.com/PycakeSL/Bondage-Club-Graphical-Overhaul/issues
// @downloadURL  https://github.com/PycakeSL/Bondage-Club-Graphical-Overhaul/raw/main/dist/bondage-club-graphical-overhaul.user.js
// @license      GPL-3.0-only
// @run-at       document-end
// @grant        none
// ==/UserScript==
// Copyright (C) 2026 PycakeSL. Free software under the GNU General Public License,
// version 3, without any warranty: https://www.gnu.org/licenses/gpl-3.0.html
// The makers of Bondage Club have an additional permission to build it into the game:
// https://github.com/PycakeSL/Bondage-Club-Graphical-Overhaul/blob/main/PERMISSION.md
// Made from the files in src/ by tools/build.mjs: change those, not this one.
/*
The icons are from Tabler Icons, https://tabler.io/icons, under this license:

MIT License

Copyright (c) 2020-2026 Paweł Kuna

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

(function() {

// package.json
	var version = "0.6.1";
	var homepage = "https://github.com/PycakeSL/Bondage-Club-Graphical-Overhaul";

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

// src/core/stage.js
/** What everything is drawn on: the game's picture, or for a moment a sheet in between. */
	const stage = { ctx: null };
	/**
	* Draws through the blur that the game has switched on. All at once, because blurring every
	* drop of rain by itself would be far too slow.
	* @param {{x: number, y: number, w: number, h: number}} area
	*/
	function throughBlur({ x, y, w, h }, draw) {
		const { ctx } = stage;
		if (!ctx.filter || ctx.filter === "none") {
			draw();
			return;
		}
		const sheet = takeCanvas(Math.ceil(w), Math.ceil(h));
		stage.ctx = sheet.getContext("2d");
		stage.ctx.setTransform(1, 0, 0, 1, -x, -y);
		try {
			draw();
		} finally {
			stage.ctx = ctx;
		}
		ctx.drawImage(sheet, x, y);
		giveBack(sheet);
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

// src/look/categories.js
/**
	* @typedef {{ name: string, words: string, kind?: 'friends' | 'games' | 'maps' | 'full' }} Category
	*   `words` have commas between them. `kind` is something the game itself says about a room.
	* @typedef {{ text: string, friends: boolean, games: boolean, maps: boolean, full: boolean }} Facts
	*/
	/** @type {readonly Category[]} */
	const USUAL = [
		{
			name: "Friends here",
			kind: "friends",
			words: ""
		},
		{
			name: "AFK",
			words: "afk, idle, brb, away from keyboard"
		},
		{
			name: "Entry Consent",
			words: "entry = consent, entering = consent, enter = consent, join = consent, joining = consent, consent on entry, consent by entering, consent = entry, own risk"
		},
		{
			name: "Kidnap",
			words: "kidnap, abduct"
		},
		{
			name: "Games",
			kind: "games",
			words: "club card, cards, poker, larp, chess, quiz, bingo, board game, game night, truth or dare"
		},
		{
			name: "Maps",
			kind: "maps",
			words: "map"
		},
		{
			name: "Roleplay",
			words: "rp, erp, roleplay, role play, story"
		},
		{
			name: "New players",
			words: "new player, newbie, newcomer, beginner, tutorial, questions"
		},
		{
			name: "Chill",
			words: "chill, hangout, hang out, relax, cafe, cozy, cosy, lounge"
		},
		{
			name: "Full",
			kind: "full",
			words: ""
		}
	];
	const OTHERS$1 = "Everything else";
	const KINDS$1 = [
		"friends",
		"games",
		"maps",
		"full"
	];
	const NAME_LENGTH = 40;
	const WORDS_LENGTH = 400;
	const ACCENTS = /[\u0300-\u036f]/g;
	/** Every letter of these is a word of its own, as there are no spaces between words. */
	const WITHOUT_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
	/** "Entry = Consent", "entry is consent" and "entry - consent" all say the same. */
	const JOINTS = / (?:is|means|equals|implies)(?= )/g;
	/** A text as words with one space around each, without capitals, accents and signs. */
	function plain(text) {
		return ` ${text.normalize("NFKD").replace(ACCENTS, "").toLowerCase().replace(/['’]/g, "").replace(WITHOUT_SPACES, " $& ").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
	}
	const joined = (text) => {
		const short = text.replace(JOINTS, "");
		return short.trim() ? short : text;
	};
	const DENIALS = / (?:no|not|non|without|anti)$/;
	/**
	* Whether a word is in a text. It also finds longer words that begin with it, so that "kidnap"
	* finds "kidnappers". Very short ones have to be the whole word: "rp" is not in "rpm".
	*/
	function has(text, word) {
		const isShort = word.length <= 3;
		for (let at = text.indexOf(` ${word}`); at >= 0; at = text.indexOf(` ${word}`, at + 1)) {
			const after = text.slice(at + 1 + word.length);
			if (isShort && !/^s? /.test(after) && !/[^\p{ASCII}]/u.test(word)) continue;
			if (!DENIALS.test(text.slice(0, at))) return true;
		}
		return false;
	}
	/** The words of a category, ready to be looked for. */
	const wordsOf = (words) => words.split(/[,;\n]/).map((word) => joined(plain(word)).trim()).filter(Boolean);
	/** @returns {(facts: Facts) => boolean} whether a room belongs to a category */
	function matcher({ kind, words }) {
		const wanted = wordsOf(words);
		return (facts) => {
			if (kind && facts[kind]) return true;
			if (!wanted.length) return false;
			const text = joined(plain(facts.text));
			return wanted.some((word) => has(text, word));
		};
	}
	/**
	* Puts each room into one category. Rooms with friends come first of all, full rooms go with
	* the other full ones, and every other room goes to the first category that fits.
	* @template {{ facts: Facts }} Room
	* @param {Room[]} rooms
	* @param {readonly Category[]} categories
	*/
	function sortRooms(rooms, categories) {
		const groups = categories.map((category) => ({
			...category,
			fits: matcher(category),
			/** Those that are listed here */
			rooms: [],
			/** All that would belong here, also those that are listed somewhere else */
			all: []
		}));
		const others = {
			name: OTHERS$1,
			words: "",
			rooms: [],
			all: []
		};
		const early = ["friends", "full"].map((kind) => groups.find((group) => group.kind === kind)).filter(Boolean);
		for (const room of rooms) {
			const fitting = groups.filter(({ fits }) => fits(room.facts));
			for (const group of fitting) group.all.push(room);
			const home = early.find(({ kind }) => room.facts[kind]) ?? fitting.find(({ kind }) => kind !== "full") ?? fitting[0] ?? others;
			home.rooms.push(room);
			if (home === others) others.all.push(room);
		}
		return [...groups, others];
	}
	/** What was saved, as far as it can be used. Null when it is no list at all. */
	function readCategories(saved) {
		if (!Array.isArray(saved)) return null;
		const names = /* @__PURE__ */ new Set();
		return saved.flatMap((one) => {
			if (typeof one?.name !== "string" || typeof one.words !== "string") return [];
			const name = one.name.trim().slice(0, 40);
			const kind = KINDS$1.includes(one.kind) ? one.kind : void 0;
			const words = one.words.trim().slice(0, 400);
			if (!name || names.has(name) || !kind && !words) return [];
			names.add(name);
			return [kind ? {
				name,
				kind,
				words
			} : {
				name,
				words
			}];
		});
	}
	const isUsual = (categories) => JSON.stringify(categories) === JSON.stringify(USUAL);

// src/settings.js
	const STORE = "BCGO";
	const ROOMS_STORE = "BCGORooms";
	/** Where they were while the plugin was called Bondage Club Graphics+, and BC Room Light. */
	const OLD_STORES = ["BCGPlus", "BCRoomLight"];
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
		["air", "Lamp glow, dust, sand, rain and snow"],
		["soft", "Slightly blurred background"],
		["sharp", "Sharper characters"]
	];
	/** The new look of the game's screens. It is a part of its own: it works without the rest. */
	const LOOK = ["look", "New look for all screens, with the chat at the side"];
	/** Switches that are off until somebody wants them. */
	const CHOICES = [["plainWardrobe", "No effects where clothes and colours are chosen"]];
	/** Sliders on the settings page: what they set, from where to where, and what is usual. */
	const SLIDERS = [
		{
			name: "breath",
			text: "How deep people breathe",
			low: 0,
			high: 150,
			step: 5,
			usual: 60,
			unit: "%"
		},
		{
			name: "pace",
			text: "Breaths per minute",
			low: 3,
			high: 20,
			step: 1,
			usual: 9,
			unit: ""
		},
		{
			name: "volume",
			text: "Sound of rain and wind",
			low: 0,
			high: 100,
			step: 5,
			usual: 40,
			unit: "%"
		}
	];
	const settings = { strength: 1 };
	for (const { name, usual } of SLIDERS) settings[name] = usual;
	for (const [name] of [...PARTS, LOOK]) settings[name] = true;
	for (const [name] of CHOICES) settings[name] = false;
	settings.motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
	try {
		const saved = JSON.parse([STORE, ...OLD_STORES].map((name) => localStorage.getItem(name)).find(Boolean) ?? "{}");
		for (const [name] of [
			...PARTS,
			LOOK,
			...CHOICES
		]) if (typeof saved[name] === "boolean") settings[name] = saved[name];
		for (const { name, low, high } of SLIDERS) if (Number.isFinite(saved[name])) settings[name] = clamp(saved[name], low, high);
		if (STRENGTHS[saved.strength]) settings.strength = saved.strength;
	} catch {}
	const save = () => localStorage.setItem(STORE, JSON.stringify(settings));
	/**
	* How rooms are listed: the player's own categories, or null as long as they are the usual ones,
	* and the names of those that are folded.
	*/
	const roomList = {
		categories: null,
		shut: ["Full"]
	};
	try {
		const saved = JSON.parse(localStorage.getItem(ROOMS_STORE) ?? "{}");
		roomList.categories = readCategories(saved.categories);
		if (Array.isArray(saved.shut)) roomList.shut = saved.shut.filter((name) => typeof name === "string").slice(0, 200);
	} catch {}
	const saveRoomList = () => localStorage.setItem(ROOMS_STORE, JSON.stringify(roomList));
	/** The chosen strength as a number; 1 is normal. */
	const strength = () => STRENGTHS[settings.strength][1];

// src/people/placed.js
/**
	* Where a picture is worn, such as Cloth. The addresses are
	* Assets/Female3DCG/<group>/... or Assets/Female3DCG/Override/<body>/<group>/...
	* Addons may put the address of their own website in front.
	*/
	const groupOf = (url) => /(?:^|\/)Assets\/[^/]+\/(?:Override\/[^/]+\/)?([^/]+)\//.exec(url)?.[1] ?? "";
	/**
	* Lets the game draw a picture, and says where on the character it went.
	* @param {() => unknown} draw
	* @returns {null | number[] | undefined} what `transform` needs to put a square of one by one
	*   there; null when the game drew nothing; undefined when the graphics card was not used
	*/
	function watchPlace(draw) {
		const gl = GLDrawCanvas?.GL;
		if (!gl || gl.isContextLost()) {
			draw();
			return;
		}
		let place = null;
		const { uniformMatrix4fv } = gl;
		gl.uniformMatrix4fv = function(where, turned, m) {
			const w = gl.canvas.width / 2, h = gl.canvas.height / 2;
			place = [
				m[0] * w,
				-m[1] * h,
				m[4] * w,
				-m[5] * h,
				(m[12] + 1) * w,
				(1 - m[13]) * h
			];
			return uniformMatrix4fv.apply(this, arguments);
		};
		try {
			draw();
		} finally {
			delete gl.uniformMatrix4fv;
		}
		return place;
	}
	/**
	* Lets the game cut a hole, and says where it went.
	* @param {() => unknown} cut
	* @returns {number[] | undefined} its left, top, width and height on the sheet of the graphics
	*   card; undefined when that was not used
	*/
	function watchHole(cut) {
		const gl = GLDrawCanvas?.GL;
		if (!gl || gl.isContextLost()) {
			cut();
			return;
		}
		let hole;
		const { scissor } = gl;
		gl.scissor = function(x, y, width, height) {
			hole = [
				x,
				gl.canvas.height - y - height,
				width,
				height
			];
			return scissor.apply(this, arguments);
		};
		try {
			cut();
		} finally {
			delete gl.scissor;
		}
		return hole;
	}
	/**
	* The game's drawing functions, writing down what is drawn on the way.
	* @param {object[]} layers gets every picture, and every hole that is cut
	*/
	function noting(layers, draw) {
		const image = (name) => (url, x, y, options) => {
			const place = watchPlace(() => draw[name](url, x, y, options));
			if (place !== null) layers.push({
				url,
				x,
				y,
				options,
				place
			});
		};
		return {
			...draw,
			drawImage: image("drawImage"),
			drawImageColorize: image("drawImageColorize"),
			clearRect: (...area) => {
				const hole = watchHole(() => draw.clearRect(...area));
				layers.push({ clear: hole ?? area });
			}
		};
	}
	/** What was drawn and where, to tell whether it is the same as the last time. */
	const listOf = (layers) => layers.map((layer) => layer.url ? `${layer.url} ${layer.place}` : layer.clear).join();
	/** Draws a picture of the clothes where the game has it, without its colour. */
	function drawPlaced(sheet, { image, x, y, options, place }, more) {
		const plain = {
			...options,
			HexColor: void 0,
			...more
		};
		if (!place) {
			DrawImageEx(image, sheet, x, y, plain);
			return;
		}
		const before = sheet.getTransform();
		sheet.transform(...place);
		sheet.scale(1 / image.width, 1 / image.height);
		sheet.translate(-x, -y);
		DrawImageEx(image, sheet, x, y, {
			...plain,
			Mirror: false,
			Invert: false,
			Rotation: 0
		});
		sheet.setTransform(before);
	}
	/** The left, top, right and bottom of a placed picture. */
	function edgesOf({ image, x, y, options, place }) {
		if (!place) {
			if (options.Rotation) return [
				-1e400,
				-1e400,
				1e400,
				1e400
			];
			return [
				x,
				y,
				x + image.width,
				y + image.height
			];
		}
		const [a, b, c, d, e, f] = place;
		const across = [
			e,
			e + a,
			e + c,
			e + a + c
		], down = [
			f,
			f + b,
			f + d,
			f + b + d
		];
		return [
			Math.min(...across),
			Math.min(...down),
			Math.max(...across),
			Math.max(...down)
		];
	}

// src/people/record.js
/**
	* What we made for each character, thrown away when the game redraws them.
	* `lit`       their pictures in the light of the room (people/lit.js)
	* `apart`     themselves and the furniture they are in (people/furniture.js)
	* `kept`      what `apart` can take over from the last time, while their clothes blink
	* `shadow`    their outline as a shadow (people/shadows.js)
	* `layers`    the clothes the game drew, in order
	* `surface`   the map of what shines and what is in the shade (people/surface.js)
	* `late`      addresses of pictures that were still missing for that map
	* `look`      what they wear, `since` when, and when it was last `measured`
	* `shown`     what was drawn last, and where
	* `fade`      the pictures that are fading out (people/movement.js)
	*/
	const newRecord = () => ({
		lit: [],
		apart: void 0,
		kept: null,
		shadow: void 0,
		layers: [],
		surface: null,
		late: [],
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
	/** Every canvas that a record holds on to. */
	const canvasesOf = (record) => [
		record.surface?.canvas,
		record.shadow?.canvas,
		...record.lit.map(({ canvas }) => canvas),
		...record.apart?.parts.flatMap(({ open, closed, surface }) => [
			open,
			closed,
			surface?.canvas
		]) ?? [],
		...[...record.kept?.surfaces.values() ?? []].map((surface) => surface?.canvas),
		...record.fade?.pictures.map(({ canvas }) => canvas) ?? []
	].filter(Boolean);

// src/people/shadows.js
	const SMALL$1 = 4;
	const outline = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
	/** Puts pictures together in a small size, and tells what is solid; null when it cannot be read. */
	function smallOf(pictures) {
		const width = Math.ceil(pictures[0].width / SMALL$1), height = Math.ceil(pictures[0].height / SMALL$1);
		Object.assign(outline.canvas, {
			width,
			height
		});
		for (const picture of pictures) outline.drawImage(picture, 0, 0, width, height);
		let alpha;
		try {
			alpha = outline.getImageData(0, 0, width, height).data;
		} catch {
			return null;
		}
		const solid = (x, y) => alpha[(y * width + x) * 4 + 3] > 110;
		const rowUsed = (y) => {
			for (let x = 0; x < width; x++) if (solid(x, y)) return true;
			return false;
		};
		let low = height - 1, high = 0;
		while (low > 0 && !rowUsed(low)) low--;
		while (high < low && !rowUsed(high)) high++;
		return low <= high ? null : {
			width,
			height,
			solid,
			low,
			high
		};
	}
	/** Between which rows pictures show something, or null when they show nothing. */
	function rowsOf(pictures) {
		const small = pictures.length ? smallOf(pictures) : null;
		return small && {
			low: (small.low + 1) * SMALL$1,
			high: small.high * SMALL$1
		};
	}
	/** The outline of a character as a soft shadow, and where it touches the ground. */
	function shadowOf(C) {
		const record = recordOf(C);
		if (record.shadow !== void 0) return record.shadow;
		const small = smallOf([C.Canvas]);
		if (!small) return record.shadow = null;
		const { width, height, solid, low, high } = small;
		const touches = [];
		const band = Math.max(high, low - 9);
		for (let x = 0, from = -1; x <= width; x++) {
			let on = false;
			for (let y = band; x < width && y <= low && !on; y++) on = solid(x, y);
			if (on && from < 0) from = x;
			if (!on && from >= 0) {
				if (x - from > 2) touches.push([from * SMALL$1, x * SMALL$1]);
				from = -1;
			}
		}
		if (!touches.length) return record.shadow = null;
		const soft = takeCanvas(width, height).getContext("2d");
		soft.filter = "blur(2.5px)";
		soft.drawImage(outline.canvas, 0, 0);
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
			low: (low + 1) * SMALL$1,
			high: high * SMALL$1,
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
		stage.ctx.globalAlpha = clamp(alpha, 0, 1);
		stage.ctx.drawImage(spot, x - width / 2, y - height / 2, width, height);
	}
	/** Where on the screen somebody can be seen: their middle, and half of how tall they are. */
	function seenAt(place) {
		const { C, x, y, width, height, from, rows, flipped } = place;
		const shadow = C.Canvas && shadowOf(C);
		const onScreen = (row) => {
			const down = clamp((row - from) / rows, 0, 1) * height;
			return flipped ? y + height - down : y + down;
		};
		const [one, other] = shadow ? [shadow.high, shadow.low].map(onScreen) : [y, y + height];
		return {
			x: x + width / 2,
			y: (one + other) / 2,
			half: Math.abs(one - other) / 2
		};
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
		const { C, x, width, usual } = place;
		const shadow = C.Canvas && shadowOf(C);
		if (!shadow) return;
		const power = strength();
		const scale = width / C.Canvas.width;
		const { lowest, floor, raised, hanging } = lowestOf(shadow, place);
		if (hanging) {
			drawSpot(x + width / 2, floor, usual * .6, usual * .13, (.4 - clamp(raised, 0, .5) * .4) * power);
			return;
		}
		const { touches } = shadow;
		const left = touches[0][0], right = touches.at(-1)[1];
		const middle = (left + right) / 2;
		const ground = lowest - 6 * scale;
		const away = -clamp((scene.lightX - (x + width / 2)) / scene.bounds.w * 1.8, -1, 1) * .75;
		stage.ctx.save();
		stage.ctx.globalAlpha = clamp((.2 + .4 * scene.light.key.strength) * power, 0, .8);
		stage.ctx.transform(1, 0, -away, .24, x + middle * scale, ground);
		stage.ctx.drawImage(shadow.canvas, -middle * scale, -shadow.low * scale, width, C.Canvas.height * scale);
		stage.ctx.restore();
		drawSpot(x + middle * scale, ground, (right - left + 130) * scale, 58 * scale, .5 * power);
		for (const [a, b] of touches) drawSpot(x + (a + b) / 2 * scale, ground + 2 * scale, (b - a + 34) * scale, 26 * scale, .85 * power);
		stage.ctx.globalAlpha = 1;
	}
	/**
	* Shadows belong under everybody, so they are drawn before the first person, from
	* the places of the frame before. That is a few hundredths of a second old.
	*/
	function drawShadows(places, scene) {
		const { x, y, w, h } = scene.bounds;
		stage.ctx.save();
		stage.ctx.beginPath();
		stage.ctx.rect(x, y, w, h);
		stage.ctx.clip();
		for (const place of places) drawShadow(place, scene);
		stage.ctx.restore();
	}

// src/people/furniture.js
	const HOLDS = [
		"Enclose",
		"OneWayEnclose",
		"Mounted"
	];
	/** More changes than this would cost too much memory, and hardly anything has them. */
	const MOST = 7;
	/** The places on somebody where they wear what holds them, such as ItemDevices. */
	const holdersOf = (C) => new Set(C.Appearance.filter((item) => item.Asset.Group.Name === "ItemDevices" || HOLDS.some((effect) => InventoryItemHasEffect(item, effect))).map(({ Asset }) => Asset.DynamicGroupName ?? Asset.Group.Name));
	/** What is being taken apart now. */
	let work = null;
	/** Whether this is about `C`: a costume may draw a second character on the way. */
	const isTakingApart = (C) => work?.C === C;
	/** The sheets the game is drawing on, for open and for closed eyes, and where on them. */
	function sheetsNow({ Canvas, CanvasBlink }) {
		const card = GLDrawCanvas?.GL;
		return GLVersion === "No WebGL" || !card || card.isContextLost() ? [[Canvas, 0], [CanvasBlink, 0]] : [[GLDrawCanvas, 0], [GLDrawCanvas, -GLDrawCanvas.width / 2]];
	}
	/** Keeps what is there as one part, and starts the next on empty sheets. */
	function nextPart(draw) {
		const { C, parts, moves, layers } = work;
		const { width, height } = C.Canvas;
		const [open, closed] = sheetsNow(C).map(([sheet, x]) => {
			const copy = takeCanvas(width, height);
			copy.getContext("2d").drawImage(sheet, x, 0);
			return copy;
		});
		parts.push({
			open,
			closed,
			moves,
			layers
		});
		work.layers = [];
		draw.clearRect(-width, 0, 3 * width, height);
		draw.clearRectBlink(-width, 0, 3 * width, height);
	}
	/** The game's drawing functions, watching for changes between clothes and furniture. */
	function watchParts(draw) {
		const image = (name) => (url, x, y, options) => {
			const moves = !work.holders.has(groupOf(url));
			work.moves ??= moves;
			const tints = options?.BlendingMode && options.BlendingMode !== "source-over";
			if (moves !== work.moves && !tints) {
				nextPart(draw);
				work.moves = moves;
			}
			return noting(work.layers, draw)[name](url, x, y, options);
		};
		/** Holes go through everything drawn so far. */
		const hole = (name, eyes) => (...area) => {
			const { parts } = work;
			const cut = watchHole(() => draw[name](...area));
			const clear = cut ?? area;
			if (cut && eyes === "closed") clear[0] -= GLDrawCanvas.width / 2;
			for (const part of parts) part[eyes].getContext("2d").clearRect(...clear);
			if (eyes === "open") for (const { layers } of [...parts, work]) layers.push({ clear });
		};
		return {
			...draw,
			drawImage: image("drawImage"),
			drawImageBlink: image("drawImageBlink"),
			drawImageColorize: image("drawImageColorize"),
			drawImageColorizeBlink: image("drawImageColorizeBlink"),
			clearRect: hole("clearRect", "open"),
			clearRectBlink: hole("clearRectBlink", "closed")
		};
	}
	function takeApart(C, holders) {
		const { Canvas, CanvasBlink, MustDraw } = C;
		const { width, height } = Canvas;
		const open = takeCanvas(width, height), closed = takeCanvas(width, height);
		Object.assign(C, {
			Canvas: open,
			CanvasBlink: closed
		});
		work = {
			C,
			holders,
			parts: [],
			moves: void 0,
			layers: []
		};
		const { parts } = work;
		try {
			CharacterAppearanceBuildCanvas(C);
			parts.push({
				open,
				closed,
				moves: work.moves ?? true,
				layers: work.layers
			});
		} finally {
			work = null;
			Object.assign(C, {
				Canvas,
				CanvasBlink,
				MustDraw
			});
		}
		const body = recordOf(C).kept?.body ?? rowsOf(parts.filter(({ moves }) => moves).map((part) => part.open));
		if (!body || parts.length > MOST) {
			for (const part of parts) [part.open, part.closed].forEach(giveBack);
			return {
				parts: [],
				body: null
			};
		}
		const front = parts.findLastIndex(({ moves }) => !moves);
		parts.forEach((part, i) => {
			part.inside = i < front && C.IsEnclose();
			if (part.moves) return;
			giveBack(part.closed);
			part.closed = part.open;
		});
		return {
			parts,
			body
		};
	}
	/**
	* Somebody and the furniture they are in, from back to front, or null when they are in none.
	* Each part has its picture with `open` and with `closed` eyes, the `layers` it is made of,
	* whether it `moves`, and whether it is `inside` something. `body` is where in the picture
	* they are themselves.
	* @returns {null | {parts: object[], body: null | {low: number, high: number}}}
	*/
	function partsOf(C) {
		const record = recordOf(C);
		if (record.apart !== void 0) return record.apart;
		const holders = holdersOf(C);
		return record.apart = holders.size ? takeApart(C, holders) : null;
	}

// src/shaders/person.frag
	var person_default$1 = "#version 300 es\n// Lights one character. The drawings are flat, so their roundness is guessed from\n// their outline: near an edge the surface turns away from us, towards that edge.\nprecision highp float;\nuniform sampler2D tex, surface; // surface: red is gloss, green is metal, blue is shade\nuniform vec2 px;\nuniform vec3 top, bottom, key;\nuniform vec2 toLight;\nuniform float level, power, amount, flip, shine, depth, crisp, blurred;\nin vec2 uv; out vec4 result;\n\nvec2 outward(float radius, float lod) {\n	vec2 sum = vec2(0.0);\n	for (int i = 0; i < 12; i++) {\n		float angle = float(i) * 0.5235988;\n		vec2 d = vec2(cos(angle), sin(angle));\n		sum -= d * textureLod(tex, uv + d * radius * px, lod).a;\n	}\n	return sum / 3.0;\n}\n\nfloat brightness(vec2 at, float lod) { return dot(textureLod(tex, at, lod).rgb, vec3(0.2126, 0.7152, 0.0722)); }\n\n// Which way the surface of a shiny thing faces: its own outline gives the big\n// round shape, and the painted folds (brighter means facing us) the small one.\nvec3 facing(vec2 broad) {\n	vec2 piece = vec2(0.0);\n	for (int i = 0; i < 8; i++) {\n		float angle = float(i) * 0.7853982;\n		vec2 d = vec2(cos(angle), sin(angle));\n		vec2 m = textureLod(surface, uv + d * 13.0 * px, 3.0).rg;\n		piece -= d * max(m.r, m.g);\n	}\n	vec2 dx = vec2(3.0 * px.x, 0.0), dy = vec2(0.0, 3.0 * px.y);\n	vec2 fold = vec2(brightness(uv - dx, 1.5) - brightness(uv + dx, 1.5), brightness(uv - dy, 1.5) - brightness(uv + dy, 1.5));\n	fold /= brightness(uv, 3.0) + 0.22;\n	vec2 tilt = broad * 0.62 + piece * 0.12 + clamp(fold, -1.0, 1.0) * 0.3;\n	tilt *= min(1.0, 0.96 / max(length(tilt), 0.001));\n	return vec3(tilt, sqrt(1.0 - dot(tilt, tilt)));\n}\n\nvoid main() {\n	vec4 c = texture(tex, uv);\n	if (c.a < 0.004) { result = vec4(0.0); return; }\n	vec3 flat_ = c.rgb / c.a;\n	if (crisp > 0.0) {\n		vec4 around = textureLod(tex, uv, blurred);\n		flat_ += clamp((flat_ - around.rgb / max(around.a, 0.01)) * crisp, -0.1, 0.1) * smoothstep(0.6, 1.0, around.a);\n	}\n	vec3 base = pow(clamp(flat_, 0.0, 1.0), vec3(2.2));\n\n	vec2 broad = outward(30.0, 4.0);\n	float form = clamp(dot(broad, toLight), -1.0, 1.0);\n	float across = clamp((uv.x - 0.5) / px.x / 156.0, -1.0, 1.0) * toLight.x; // a body is about that wide\n	float side = clamp(form * 0.8 + across * 0.6, -1.0, 1.0);\n	float rim = smoothstep(0.25, 0.95, dot(outward(7.0, 2.0), toLight));\n\n	float down = mix(uv.y, 1.0 - uv.y, flip);\n	vec3 ambient = mix(top, bottom, smoothstep(0.35, 1.0, down)) * (1.0 - 0.5 * power);\n	vec3 direct = key * power * 1.15 * pow(0.5 + 0.5 * side, 1.5);\n	vec3 light = (ambient + direct) * level * mix(1.06, 0.82, smoothstep(0.4, 1.0, down));\n	light = mix(vec3(1.0), light, amount);\n	vec3 lit = base * max(light, vec3(0.0));\n	lit += key * rim * power * amount * (0.07 + 0.8 * base) * (0.4 + 0.6 * level);\n\n	vec3 clothes = texture(surface, uv).rgb;\n	// Shade under a collar or a skirt: darker, and deeper in colour than grey would be.\n	float shade = min(clothes.b * depth, 1.0);\n	lit *= mix(1.0, 0.5, shade) * pow(max(base, vec3(0.03)), vec3(0.24 * shade));\n\n	vec2 material = clothes.rg * shine;\n	if (max(material.r, material.g) > 0.02) {\n		vec3 n = facing(broad);\n		float latex = smoothstep(0.55, 0.95, material.r), leather = material.r * (1.0 - latex);\n		vec3 toEye = vec3(0.0, 0.0, 1.0);\n		vec3 lamp = normalize(vec3(toLight * 0.85, 0.7) + toEye);\n		vec3 window = normalize(vec3(-toLight.x * 0.95, toLight.y * 0.5, 0.45) + toEye); // a weaker reflection opposite\n		float a = max(dot(n, lamp), 0.0), b = max(dot(n, window), 0.0);\n		vec3 glint = key * (0.4 + 0.6 * power) * (0.35 + 0.65 * level);\n		vec3 sky = top * (0.3 + 0.7 * level);\n		// Highlights the artist painted get brighter, so the shine follows the drawing.\n		float here = brightness(uv, 0.5), nearby = brightness(uv, 4.0);\n		float painted = smoothstep(0.05, 0.7, (here - nearby) / (nearby + 0.12));\n		// The outermost edge turns away too fast to catch anything.\n		float inside = 1.0 - smoothstep(0.75, 1.0, length(broad));\n\n		lit = mix(lit, lit * 0.88, latex); // glossy things are darker where nothing reflects\n		lit += glint * latex * (inside * (pow(a, 90.0) * 0.5 + pow(a, 24.0) * 0.05) + painted * (0.15 + 0.5 * a * a));\n		lit += glint * leather * (inside * pow(a, 30.0) * (0.03 + 0.5 * base) + painted * 0.22 * a);\n		lit += sky * latex * inside * pow(b, 60.0) * 0.14;\n\n		// Metal mirrors the room: bright from above, dark from below, in its own colour.\n		float upward = mix(-n.y, n.y, flip);\n		vec3 mirror = mix(bottom * 0.35, top * 1.5, smoothstep(-0.25, 0.4, upward)) * (0.3 + 0.7 * level);\n		vec3 metal = lit * 0.55 + (base + 0.04) * mirror * 0.75 + glint * (0.3 + 0.7 * base) * pow(a, 45.0) * 1.1;\n		lit = mix(lit, metal, material.g);\n	}\n\n	result = vec4(pow(clamp(lit, 0.0, 1.0), vec3(1.0 / 2.2)) * c.a, c.a);\n}\n";

// src/shaders/person.vert
	var person_default = "#version 300 es\nin vec2 p; out vec2 uv;\nvoid main() { uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }\n";

// src/people/painter.js
	const canvas = document.createElement("canvas");
	let gl = null, where = null, pictures = null;
	/** Starts the graphics card part. Without it nobody is lit, and the rest still works. */
	function start$2() {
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
			console.error("BCGO: the lighting could not start.", gl.getProgramInfoLog(program));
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
		canvas.addEventListener("webglcontextrestored", start$2);
		start$2();
	}
	/**
	* Draws `source` into `target`: lit by `light`, with the `surface` of their clothes.
	* @param {{amount: number, shine: number, depth: number, crisp: number, zoom: number, flipped: boolean, inside: boolean}} how
	*   `inside` means in a box, where less light comes in, and from no clear side
	* @returns {boolean} whether it worked
	*/
	function paint(source, target, surface, light, toLight, { amount, shine, depth, crisp, zoom, flipped, inside }) {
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
		const level = .3 + .76 * smooth(0, .62, Math.sqrt(light.level));
		gl.uniform1f(where.level, level * (inside ? .8 : 1));
		gl.uniform1f(where.power, light.key.strength * (inside ? .6 : 1));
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

// src/people/depth.js
	const SIZE$2 = .5;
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
	function areaOf$1(pictures, w, h) {
		let [left, top, right, bottom] = [
			w,
			h,
			0,
			0
		];
		for (const picture of pictures) {
			const edges = edgesOf(picture).map((edge) => edge * SIZE$2);
			left = Math.min(left, edges[0]);
			top = Math.min(top, edges[1]);
			right = Math.max(right, edges[2]);
			bottom = Math.max(bottom, edges[3]);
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
		for (const picture of pictures) {
			const own = picture.options.BlendingMode;
			if (own && own !== "source-over") continue;
			drawPlaced(sheet, picture, { BlendingMode });
		}
		sheet.setTransform(1, 0, 0, 1, 0, 0);
	}
	/**
	* Where clothes throw shadows on what is under them, as a black picture. Made the way the
	* game stacks the clothes: every piece leaves a shadow, and hides the shadows under itself.
	* @param {boolean} flipped somebody hangs upside down, so down is up in their picture
	*/
	function drawDepth(layers, width, height, flipped) {
		const w = Math.ceil(width * SIZE$2), h = Math.ceil(height * SIZE$2);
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
			shade.drawImage(soft.canvas, ...small, x, y + (flipped ? -far : far) * SIZE$2, wide, high);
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
				for (const each of [shade, hands]) each.clearRect(...clear.map((v) => v * SIZE$2));
				continue;
			}
			const cast = castOf(group);
			if (!cast) continue;
			if (HANDS.test(group)) {
				stamp(hands, SIZE$2, pictures);
				holding = true;
				continue;
			}
			if (!BEHIND_HANDS.test(group)) layHands();
			if (cast.dark) {
				clearSoft();
				stamp(soft, SIZE$2 * SOFTER, pictures);
				laySoft(areaOf$1(pictures, w, h), cast);
			}
			stamp(shade, SIZE$2, pictures, "destination-out");
			if (holding) stamp(hands, SIZE$2, pictures, "destination-out");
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
		for (const layer of layers.slice(first)) {
			const { options, clear, material } = layer;
			for (const kind in sheets) {
				const map = sheets[kind];
				if (clear) {
					map.clearRect(...clear);
					continue;
				}
				if (options.BlendingMode && options.BlendingMode !== "source-over") continue;
				drawPlaced(map, layer, { BlendingMode: "destination-out" });
				if (material[kind]) drawPlaced(map, layer, { Alpha: (options.Alpha ?? 1) * material[kind] });
			}
		}
		return [["#F00", sheets.gloss], ["#0F0", sheets.metal]];
	}

// src/people/surface.js
	const known$1 = /* @__PURE__ */ new Map();
	/** What a clothes picture shows: where it is worn, its name, and what it is made of. */
	function pieceOf(C, url) {
		let piece = known$1.get(url);
		if (piece) return piece;
		const [name, ...parts] = url.split("/").at(-1).replace(/\.png$/i, "").split("_");
		const group = groupOf(url);
		const asset = AssetGet(C.AssetFamily, group, name) ?? C.Appearance.find((item) => item.Asset.Name === name)?.Asset;
		const material = asset && !asset.Group.Name.startsWith("Hair") ? materialFrom(name, parts, asset.Fetish ?? []) : {
			gloss: 0,
			metal: 0
		};
		if (group === "ItemDevices") material.metal *= .4;
		piece = {
			group,
			name,
			material
		};
		known$1.set(url, piece);
		return piece;
	}
	/**
	* The pictures of these layers. Looking one up is slow, so it is done once for each. One that
	* is still loading is left out, and its address goes to `late`.
	*/
	function loaded(C, layers, late) {
		const there = [];
		for (const layer of layers) {
			if (layer.clear) {
				there.push(layer);
				continue;
			}
			const image = DrawGetImage(layer.url);
			if (image) there.push({
				...layer,
				...pieceOf(C, layer.url),
				image
			});
			else late.push(layer.url);
		}
		return there;
	}
	/**
	* The game draws somebody again when a picture of their clothes arrives, but not for their
	* arms and hands. So we look for those, and throw away what was made without them.
	*/
	function lookForLate(C) {
		const record = recordOf(C);
		if (!record.late.some((url) => DrawGetImage(url))) return;
		record.late = [];
		const parts = record.apart?.parts ?? [];
		const kept = record.kept?.surfaces;
		const made = [record, ...parts].map(({ surface }) => surface);
		for (const surface of [...made, ...kept?.values() ?? []]) giveBack(surface?.canvas);
		record.surface = null;
		for (const part of parts) part.surface = null;
		kept?.clear();
		for (const picture of record.lit) picture.key = null;
	}
	/** Adds pictures to a map, each in its own colour. */
	function addTo(map, sheets) {
		const { width, height } = map.canvas;
		map.globalCompositeOperation = "lighter";
		for (const [colour, sheet] of sheets) {
			sheet.globalCompositeOperation = "source-in";
			sheet.fillStyle = colour;
			sheet.fillRect(0, 0, width, height);
			map.drawImage(sheet.canvas, 0, 0, width, height);
			giveBack(sheet.canvas);
		}
		return map.canvas;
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
		const layers = loaded(C, record.layers, record.late);
		const sheets = settings.shine ? drawMaterials(layers, width, height) : [];
		if (settings.depth) sheets.push(["#00F", drawDepth(layers, width, height, flipped)]);
		let canvas = null;
		if (sheets.length) {
			const map = takeCanvas(width, height).getContext("2d");
			map.fillRect(0, 0, width, height);
			canvas = addTo(map, sheets);
		}
		record.surface = {
			key,
			canvas
		};
		return canvas;
	}
	/**
	* The same map for one part of somebody in furniture. The shadows are those of everything
	* together, but only the part itself shines: not what is behind a wire door on the door too.
	*/
	function surfaceOfPart(C, flipped, part) {
		const whole = surfaceOf(C, flipped);
		if (!whole || !settings.shine) return whole;
		const { kept, surface } = recordOf(C);
		const { key } = surface;
		if (part.surface?.key === key) return part.surface.canvas;
		const list = kept && listOf(part.layers);
		if (kept?.surfaces.get(list)?.key === key) {
			part.surface = kept.surfaces.get(list);
			kept.surfaces.delete(list);
			return part.surface.canvas;
		}
		giveBack(part.surface?.canvas);
		const { width, height } = whole;
		const map = takeCanvas(width, height).getContext("2d");
		map.drawImage(whole, 0, 0);
		map.globalCompositeOperation = "multiply";
		map.fillStyle = "#00F";
		map.fillRect(0, 0, width, height);
		part.surface = {
			key,
			canvas: addTo(map, drawMaterials(loaded(C, part.layers, []), width, height))
		};
		return part.surface.canvas;
	}

// src/people/lit.js
	const isPainted = () => settings.light || settings.shine || settings.depth || settings.sharp;
	/** How a room lights somebody who stands at `place`. */
	function lightingOf({ x, width, C, flipped }, { light, lightX, bounds }) {
		return {
			light,
			across: lightX === null ? -.25 : Math.round(clamp((lightX - x - width / 2) / bounds.w * 1.8, -1, 1) * 4) / 4,
			flipped,
			step: Math.round(clamp(width / C.Canvas.width, .25, 1) * 8) / 8
		};
	}
	/**
	* The place where a finished picture is kept. The game may draw somebody twice in one frame,
	* so there can be several; one that has not been used for a while is painted over.
	*/
	function keptFor({ lit }, source, key) {
		const own = lit.filter((entry) => entry.source === source).sort((a, b) => a.used - b.used);
		let entry = own.find((one) => one.key === key);
		if (!entry && (own.length > 2 || own[0]?.used < CurrentTime - 100)) [entry] = own;
		if (!entry) {
			entry = {
				source,
				key: null,
				canvas: takeCanvas(source.width, source.height)
			};
			lit.push(entry);
		}
		entry.used = CurrentTime;
		return entry;
	}
	/**
	* One of somebody's pictures in the light of the room.
	* @param {string[]} veils colours that the game lays over people when your eyes are covered
	* @param {object} [part] when it is only a part of them, see people/furniture.js
	* @returns {HTMLCanvasElement | null} null when it could not be made
	*/
	function litCanvas(C, source, { light, across, flipped, step }, veils = [], part = null) {
		if (!isPainted() && !veils.length) return source;
		const inside = !!part?.inside;
		const { light: isLit, shine, depth, sharp } = settings;
		const key = [
			light.id,
			across,
			settings.strength,
			flipped,
			isLit,
			shine,
			depth,
			sharp && step
		].concat(inside, veils).join("|");
		lookForLate(C);
		const record = recordOf(C);
		const kept = keptFor(record, source, key);
		if (kept.key === key) return kept.canvas;
		const up = -.55;
		const length = Math.hypot(across, up) * (flipped ? -1 : 1);
		const power = strength();
		const covered = veils.length > 0;
		const how = {
			amount: isLit ? power : 0,
			shine: shine ? power * (covered ? .5 : 1) : 0,
			depth: depth ? power : 0,
			crisp: sharp && !covered ? .55 : 0,
			zoom: step,
			flipped,
			inside
		};
		let done = true;
		try {
			if (isPainted()) done = paint(source, kept.canvas, part ? surfaceOfPart(C, flipped, part) : surfaceOf(C, flipped), light, [across / length, up / length], how);
			else {
				kept.canvas.width = source.width;
				kept.canvas.getContext("2d").drawImage(source, 0, 0);
			}
		} catch {
			done = false;
		}
		if (!done) {
			record.lit.splice(record.lit.indexOf(kept), 1);
			giveBack(kept.canvas);
			return null;
		}
		const ctx = kept.canvas.getContext("2d");
		ctx.globalCompositeOperation = "source-atop";
		for (const veil of veils) {
			ctx.fillStyle = veil;
			ctx.fillRect(0, 0, source.width, source.height);
		}
		ctx.globalCompositeOperation = "source-over";
		kept.key = key;
		return kept.canvas;
	}
	/** Somebody's whole picture in the light of the room, or as the game made it. */
	const pictureOf = (place, scene) => litCanvas(place.C, place.C.Canvas, lightingOf(place, scene)) ?? place.C.Canvas;
	/**
	* What to draw for somebody, from back to front. That is one picture, or several when they
	* are in furniture. `moves` tells which of them breathe.
	* @param {HTMLCanvasElement} asDrawn the picture as the game would draw it
	* @param {boolean} closed whether they are blinking
	* @param {string[]} veils see above
	* @returns {{canvas: HTMLCanvasElement, moves: boolean}[]}
	*/
	function picturesOf(place, scene, asDrawn, closed, veils) {
		const { C } = place;
		const lighting = lightingOf(place, scene);
		const apart = isPainted() || settings.motion ? partsOf(C) : null;
		if (apart?.parts.length) {
			const pictures = apart.parts.map((part) => ({
				canvas: litCanvas(C, closed ? part.closed : part.open, lighting, veils, part),
				moves: part.moves
			}));
			if (pictures.every(({ canvas }) => canvas)) return pictures;
		}
		const own = closed ? C.CanvasBlink : C.Canvas;
		return [{
			canvas: (isPainted() ? litCanvas(C, own, lighting, veils) : null) ?? asDrawn,
			moves: !apart
		}];
	}

// src/people/movement.js
	const FADE = 320;
	const ROOM = 14;
	/** What somebody wears and how they stand, to tell a change from an animation. */
	const lookOf = (C) => C.Appearance.map((item) => `${item.Asset.Group.Name}/${item.Asset.Name}/${item.Color}/${JSON.stringify(item.Property?.TypeRecord ?? "")}`).join() + JSON.stringify(C.PoseMapping ?? "");
	/** Keeps the pictures that are about to be replaced, to fade them out. */
	function keepPictures(C) {
		const record = knownRecordOf(C);
		if (!settings.motion || !record?.shown || CurrentTime - record.shown.time > 500) return null;
		if (record.fade && CurrentTime - record.fade.start < FADE) return record.fade;
		const { place, body } = record.shown;
		return {
			pictures: record.shown.pictures.map(({ canvas, moves }) => {
				if (![
					C.Canvas,
					C.CanvasBlink,
					TempCanvas.canvas
				].includes(canvas)) return {
					canvas,
					moves
				};
				const copy = takeCanvas(canvas.width, canvas.height);
				copy.getContext("2d").drawImage(canvas, 0, 0);
				return {
					canvas: copy,
					moves
				};
			}),
			place,
			body,
			start: CurrentTime,
			look: record.look
		};
	}
	let breathing = 0, breathedAt = 0;
	/** Counts on from the frame before, so that nobody jumps when the pace changes. */
	function breathsSoFar() {
		breathing += (CurrentTime - breathedAt) / 6e4 * settings.pace;
		breathedAt = CurrentTime;
		return breathing;
	}
	/** How somebody moves right now. Everybody has their own rhythm. */
	function motionOf(C, body, held, place) {
		const own = (C.MemberNumber ?? 0) * 2.399, now = CurrentTime / 1e3;
		const wave = breathsSoFar() * 2 * Math.PI + own;
		const tall = (body.low - body.high) / place.rows * place.height;
		return {
			breath: settings.breath / 100 * Math.sin(wave + .35 * Math.sin(wave)),
			sway: held || C.PoseMapping?.BodyFull ? 0 : Math.sin(now * .83 + own) * .7 + Math.sin(now * .47 + own * 1.7) * .5,
			tall: held ? Math.max(tall, place.height * .5) : tall,
			hanging: lowestOf(body, place).hanging
		};
	}
	/** Draws a picture in thin strips that each move a little. */
	function drawStrips(picture, body, { breath, sway, tall, hanging }, place) {
		const { x, y, width, height, from, rows, flipped } = place;
		/** How far down the body a part of the picture is: 0 at the top, 1 at the feet. */
		const downBody = (v) => clamp((from + v * rows - body.high) / Math.max(1, body.low - body.high), 0, 1);
		const strips = clamp(Math.round(height / 28), 8, 140);
		const start = flipped ? -(y + height) : y, end = start + height;
		/** Where in the picture a height of the screen shows, from 0 to 1. The chest lifts what is above it. */
		const rowAt = (edge) => {
			const v = (edge - start) / height;
			return clamp(v + .0034 * tall * breath * (1 - smooth(.28, .62, downBody(v))) / height, 0, 1);
		};
		stage.ctx.save();
		if (flipped) stage.ctx.scale(-1, -1);
		let top = start;
		for (let i = 0; i < strips; i++) {
			const bottom = i === strips - 1 ? end : Math.round(start + height * (i + 1) / strips);
			const a = rowAt(top), b = rowAt(bottom);
			const u = downBody((a + b) / 2);
			const loose = hanging && !flipped ? u : 1 - u;
			const shift = sway * tall * (hanging ? .008 : .0036) * loose ** 1.4;
			const wide = width * (1 + .009 * breath * Math.exp(-(((u - .3) / .12) ** 2)));
			const left = (flipped ? -(x + width) : x) + (width - wide) / 2 + shift;
			if (bottom > top && b > a) stage.ctx.drawImage(picture, 0, from + a * rows, picture.width, (b - a) * rows, left, top, wide, bottom - top);
			top = bottom;
		}
		stage.ctx.restore();
	}
	/** Draws a picture as it is. */
	function drawStill(picture, { x, y, width, height, from, rows, flipped }) {
		stage.ctx.save();
		if (flipped) stage.ctx.scale(-1, -1);
		const [left, top] = flipped ? [-(x + width), -(y + height)] : [x, y];
		stage.ctx.drawImage(picture, 0, from, picture.width, rows, left, top, width, height);
		stage.ctx.restore();
	}
	/** The pictures of one person, on top of each other. `motion` is null when nobody moves. */
	function drawStack({ pictures, body, place }, motion) {
		for (const { canvas, moves } of pictures) if (moves && motion && body) drawStrips(canvas, body, motion, place);
		else drawStill(canvas, place);
	}
	/** The old pictures turning into the new ones, `part` of the way. */
	function drawMix(old, now, motion, part) {
		const { stage: main, area } = {
			stage: stage.ctx,
			area: areaOf(now.place)
		};
		const [before, after] = [old, now].map((stack) => {
			stage.ctx = takeCanvas(Math.ceil(area.w), Math.ceil(area.h)).getContext("2d");
			stage.ctx.imageSmoothingQuality = main.imageSmoothingQuality;
			stage.ctx.setTransform(1, 0, 0, 1, -area.x, -area.y);
			drawStack(stack, motion);
			stage.ctx.setTransform(1, 0, 0, 1, 0, 0);
			return stage.ctx;
		});
		stage.ctx = main;
		after.globalCompositeOperation = "destination-in";
		after.globalAlpha = part;
		after.fillRect(0, 0, area.w, area.h);
		after.globalCompositeOperation = "lighter";
		after.globalAlpha = 1 - part;
		after.drawImage(before.canvas, 0, 0);
		main.drawImage(after.canvas, area.x, area.y);
		giveBack(before.canvas);
		giveBack(after.canvas);
	}
	const areaOf = ({ x, y, width, height }) => ({
		x: Math.floor(x) - ROOM,
		y: Math.floor(y) - ROOM,
		w: width + 28 + 1,
		h: height + 28 + 1
	});
	/**
	* Draws somebody: breathing, swaying and changing clothes softly, as far as that is on.
	* @param {{canvas: HTMLCanvasElement, moves: boolean}[]} pictures from back to front
	*/
	function drawSomebody(C, pictures, place) {
		const record = recordOf(C);
		const now = {
			pictures,
			place,
			body: record.apart ? record.apart.body : shadowOf(C)
		};
		let { fade } = record;
		const part = fade ? (CurrentTime - fade.start) / FADE : 1;
		if (fade && (!settings.motion || part >= 1 || part < 0 || fade.place.flipped !== place.flipped)) {
			for (const { canvas } of fade.pictures) giveBack(canvas);
			fade = record.fade = null;
		}
		const motion = settings.motion && now.body && pictures.some(({ moves }) => moves) ? motionOf(C, now.body, !!record.apart, place) : null;
		throughBlur(areaOf(place), () => {
			if (fade) drawMix({
				...fade,
				place: {
					...fade.place,
					x: place.x + (place.width - fade.place.width) / 2
				}
			}, now, motion, smooth(0, 1, part));
			else drawStack(now, motion);
		});
		if (settings.motion) record.shown = {
			...now,
			time: CurrentTime
		};
	}

// src/people/rebuild.js
/**
	* The outline and the shine of animated clothes stay the same while the clothes do. The
	* first seconds do not count, because pictures may still be arriving, and now and then
	* we look again.
	*/
	function keepMeasured(record, old) {
		if (!(CurrentTime - record.since > 3e3 && old.measured > record.since + 2e3) || CurrentTime - old.measured >= 1e4) return;
		record.measured = old.measured;
		record.shadow = old.shadow;
		if (listOf(old.layers) !== listOf(record.layers)) return;
		record.surface = old.surface;
		record.late = old.late;
		const { apart } = old;
		record.kept = apart?.body ? {
			body: apart.body,
			surfaces: new Map(apart.parts.map(({ layers, surface }) => [listOf(layers), surface]))
		} : old.kept;
	}
	/** The game is putting a character's picture together anew: start over, but waste nothing. */
	function rebuild(C, build) {
		if (isTakingApart(C)) return build();
		const fade = keepPictures(C), old = knownRecordOf(C);
		forget(C);
		const result = build();
		const record = recordOf(C);
		record.look = lookOf(C);
		record.since = old?.look === record.look ? old.since : CurrentTime;
		record.measured = CurrentTime;
		if (fade && !(C.HasScriptedAssets && fade.look === record.look)) record.fade = fade;
		if (!old) return result;
		if (C.HasScriptedAssets) keepMeasured(record, old);
		const inUse = new Set(canvasesOf(record));
		const spare = [...canvasesOf(old), ...fade?.pictures.map(({ canvas }) => canvas) ?? []];
		for (const canvas of spare) if (!inUse.has(canvas)) giveBack(canvas);
		return result;
	}
	/** Passes the clothes on to the game's drawing code, and writes them down on the way. */
	function noteLayers(C, draw) {
		if (isTakingApart(C)) return watchParts(draw);
		return noting(recordOf(C).layers = [], draw);
	}

// src/room/darkness.js
	const SHADE = [
		[0, 0],
		[.35, .12],
		[.7, .6],
		[1, .94]
	];
	const WIDE$1 = .72;
	/**
	* How dark the edge of the view is where somebody stands. Without it they would stand out
	* against the dark room behind them, and the blindfold would hide less than before.
	* @param {number} x their middle on the screen
	*/
	function shadeAt({ bounds, dark }, x) {
		if (!(dark > 0)) return 0;
		const away = Math.min(Math.abs((x - bounds.x) / bounds.w - .5) / WIDE$1, 1);
		const next = Math.max(SHADE.findIndex(([at]) => at >= away), 1);
		const [[from, low], [to, high]] = SHADE.slice(next - 1, next + 1);
		return Math.round((low + (high - low) * (away - from) / (to - from)) * 20) / 20;
	}
	/** Fills everything with a round, soft patch, `wide` and `high` from its middle to its edge. */
	function patch(x, y, wide, high, stops) {
		const { ctx } = stage;
		ctx.translate(x, y);
		ctx.scale(wide, high);
		const round = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
		for (const [at, colour] of stops) round.addColorStop(at, colour);
		ctx.fillStyle = round;
		ctx.fillRect(-9, -9, 18, 18);
	}
	/**
	* How it looks behind a blindfold. The game lays an even grey over the room; here the edges
	* sink into black as well. It only ever takes light away, so nobody sees more than the game
	* shows. In pitch darkness there is nothing but a faint glow around your own body.
	* @param {null | {x: number, y: number, half: number, width: number}} self your middle on the
	*   screen, half of how tall you are, and how wide your picture usually is
	*/
	function drawDarkness({ bounds: { x, y, w, h }, dark }, self) {
		const { ctx } = stage;
		const now = CurrentTime / 1e3;
		ctx.save();
		ctx.beginPath();
		ctx.rect(x, y, w, h);
		ctx.clip();
		if (dark > 0) {
			const middle = x + w * (.5 + .03 * Math.sin(now * .37)), size = 1 + .04 * Math.sin(now * .53);
			patch(middle, y + h * .56, w * WIDE$1 * size, h * .78 * size, SHADE.map(([at, dark]) => [at, `rgba(0,0,0,${dark})`]));
		} else if (self) {
			const size = 1 + .05 * Math.sin(now * .6);
			const high = Math.max(self.half * 1.1, self.width * .6);
			patch(self.x, self.y, self.width * .8 * size, high * size, [
				[0, "rgba(84,88,110,0.32)"],
				[.45, "rgba(84,88,110,0.15)"],
				[.8, "rgba(84,88,110,0.03)"],
				[1, "rgba(84,88,110,0)"]
			]);
		}
		ctx.restore();
	}

// src/sound/clips.js
/** @param {string} packed the file as base64 */
	const unpack = (audio, packed) => audio.decodeAudioData(Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)).buffer);
	/** Makes a sound as loud as every other one, and lets its end flow into its start. */
	function endless(audio, sound, overlap = 2) {
		const samples = sound.getChannelData(0);
		const both = Math.round(overlap * sound.sampleRate), length = samples.length - both;
		const loop = audio.createBuffer(1, length, sound.sampleRate);
		const out = loop.getChannelData(0);
		let power = 0;
		for (let i = 0; i < length; i++) {
			const t = Math.min(1, i / both);
			out[i] = samples[i] * Math.sqrt(t) + (t < 1 ? samples[length + i] * Math.sqrt(1 - t) : 0);
			power += out[i] ** 2;
		}
		const even = .1 / Math.sqrt(power / length + 1e-9);
		for (let i = 0; i < length; i++) out[i] *= even;
		return loop;
	}
	/** A recording of something steady, such as rain. */
	const loopOf = async (audio, packed) => endless(audio, await unpack(audio, packed));
	/** A recording that plays once, such as thunder. */
	const onceOf = unpack;
	/** Noise that is stronger in the low tones, as wind and surf are. Made here, not recorded. */
	function noise(audio, seconds = 9) {
		const sound = audio.createBuffer(1, seconds * audio.sampleRate, audio.sampleRate);
		const out = sound.getChannelData(0);
		let slow = 0, middle = 0;
		for (let i = 0; i < out.length; i++) {
			const white = Math.random() * 2 - 1;
			slow += (white - slow) * .01;
			middle += (white - middle) * .12;
			out[i] = slow * 3 + middle + white * .12;
		}
		return endless(audio, sound);
	}

// src/sound/rain-heavy.opus
	var rain_heavy_default = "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";

// src/sound/rain-light.opus
	var rain_light_default = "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";

// src/sound/thunder-far.opus
	var thunder_far_default = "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";

// src/sound/thunder-roll.opus
	var thunder_roll_default = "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";

// src/sound/weather.js
	const OFTEN = 250;
	/** How well ears that are covered still hear, and up to which tone. By the game's levels. */
	const EARS = [
		[1, 2e4],
		[.6, 1400],
		[.35, 800],
		[.15, 450],
		[0, 300]
	];
	let audio = null, all = null, ears = null;
	const playing = /* @__PURE__ */ new Map();
	/** Plays a loop twice at once, from different places in it, so that it sounds wide. */
	function playWide(loop, to) {
		for (const [side, from] of [[-.7, 0], [.7, .43]]) {
			const player = Object.assign(audio.createBufferSource(), {
				buffer: loop,
				loop: true
			});
			const pan = audio.createStereoPanner();
			pan.pan.value = side;
			player.connect(pan).connect(to);
			player.start(0, from * loop.duration);
		}
	}
	async function startRain(packed, level, volume) {
		const even = audio.createGain();
		even.gain.value = level;
		even.connect(volume);
		playWide(await loopOf(audio, packed), even);
	}
	async function startThunder(volume) {
		const claps = await Promise.all([thunder_far_default, thunder_roll_default].map((clap) => onceOf(audio, clap)));
		let next = Date.now() + 8e3 + Math.random() * 25e3;
		return () => {
			if (Date.now() < next) return;
			next = Date.now() + 4e4 + Math.random() * 8e4;
			const player = audio.createBufferSource(), far = audio.createGain(), side = audio.createStereoPanner();
			player.buffer = claps[Math.floor(Math.random() * claps.length)];
			player.playbackRate.value = .85 + Math.random() * .25;
			far.gain.value = .25 + Math.random() * .3;
			side.pan.value = Math.random() - .5;
			player.connect(far).connect(side).connect(volume);
			player.start();
		};
	}
	/** Wind is noise that howls a little: one tone in it is stronger, and wanders. */
	function startWind({ low, high, level, hiss }, volume) {
		const tone = Object.assign(audio.createBiquadFilter(), { type: "bandpass" });
		const strong = audio.createGain();
		const loop = noise(audio);
		tone.Q.value = .9;
		tone.frequency.value = low;
		playWide(loop, tone);
		tone.connect(strong).connect(volume);
		if (hiss) {
			const thin = Object.assign(audio.createBiquadFilter(), { type: "highpass" });
			const quiet = audio.createGain();
			thin.frequency.value = 3500;
			quiet.gain.value = hiss;
			playWide(loop, thin);
			thin.connect(quiet).connect(strong);
		}
		let next = 0;
		strong.gain.value = level * .5;
		return () => {
			if (Date.now() < next) return;
			next = Date.now() + 1500 + Math.random() * 3500;
			const gust = Math.random() ** 1.5;
			tone.frequency.setTargetAtTime(low + (high - low) * gust, audio.currentTime, 1.4);
			strong.gain.setTargetAtTime(level * (.35 + .65 * gust), audio.currentTime, 1.2);
		};
	}
	/** What each kind of weather is made of. */
	const KINDS = {
		rain: (volume) => startRain(rain_light_default, .8, volume),
		downpour: async (volume) => {
			await startRain(rain_heavy_default, 1, volume);
			return startThunder(volume);
		},
		sand: (volume) => startWind({
			low: 260,
			high: 780,
			level: 2.6,
			hiss: .5
		}, volume),
		snow: (volume) => startWind({
			low: 180,
			high: 480,
			level: 1.9,
			hiss: 0
		}, volume)
	};
	function start$1(kind) {
		const bed = {
			volume: audio.createGain(),
			change: null
		};
		bed.volume.gain.value = 0;
		bed.volume.connect(all);
		playing.set(kind, bed);
		new Promise((done) => done(KINDS[kind](bed.volume))).then((change) => bed.change = change, (error) => console.warn("BCGO: this browser cannot play the weather.", error));
	}
	/** How loud it should be now, from 0 to 1. The game's own volume counts too. */
	function volumeNow() {
		const game = clamp(Player.AudioSettings?.Volume ?? 0, 0, 1);
		return document.hidden ? 0 : (settings.volume / 100) ** 1.5 * game;
	}
	let broken = false;
	function open$1() {
		if (broken || navigator.userActivation?.hasBeenActive === false) return false;
		try {
			audio = new AudioContext();
		} catch (error) {
			broken = true;
			console.warn("BCGO: there is no sound here.", error);
			return false;
		}
		ears = Object.assign(audio.createBiquadFilter(), { type: "lowpass" });
		all = audio.createGain();
		all.gain.value = 0;
		all.connect(ears).connect(audio.destination);
		return true;
	}
	let looked = 0, heard = null, quietSince = 0, watch = 0;
	/**
	* Called in every frame, with what the room sounds like.
	* @param {'rain' | 'downpour' | 'sand' | 'snow' | null} kind
	*/
	function hearWeather(kind) {
		const now = Date.now();
		if (kind === heard && now - looked < OFTEN) return;
		looked = now;
		heard = kind;
		const [hears, highest] = EARS[clamp(Player.GetDeafLevel?.() ?? 0, 0, EARS.length - 1)];
		const loud = kind ? volumeNow() * hears : 0;
		if (!audio && !(loud > 0 && open$1())) return;
		if (loud > 0) {
			quietSince = 0;
			if (audio.state === "suspended") audio.resume();
			if (!playing.has(kind)) start$1(kind);
		} else if (audio.state === "running") {
			quietSince ||= now;
			if (now - quietSince > 5e3) audio.suspend();
		}
		for (const [name, bed] of playing) {
			bed.volume.gain.setTargetAtTime(name === kind ? 1 : 0, audio.currentTime, .7);
			if (name === kind) bed.change?.();
		}
		all.gain.setTargetAtTime(loud, audio.currentTime, loud > 0 ? .25 : .5);
		ears.frequency.setTargetAtTime(highest, audio.currentTime, .2);
		clearTimeout(watch);
		watch = setTimeout(() => {
			heard = void 0;
			all.gain.setTargetAtTime(0, audio.currentTime, .5);
			watch = setTimeout(() => audio.suspend(), 4e3);
		}, 1500);
	}

// src/people/reflections.js
	const ROW$1 = 3;
	/** The game leaves little floor below the feet; squeezed like this, more of somebody fits in. */
	const SQUEEZE = .55;
	const mirror = document.createElement("canvas").getContext("2d");
	/** Somebody upside down below their own feet, fading out towards us. */
	function drawReflection(place, scene) {
		const { C, x, y, width, usual, height, from, rows, flipped } = place;
		const body = C.Canvas && !flipped && shadowOf(C);
		if (!body) return;
		const { lowest, hanging } = lowestOf(body, place);
		const { bounds, floor } = scene;
		const line = lowest - .004 * height;
		const deep = bounds.y + bounds.h - line;
		if (hanging || deep < 2) return;
		const w = mirror.canvas.width = Math.ceil(width / 2), h = mirror.canvas.height = Math.ceil(deep / 2);
		mirror.setTransform(.5, 0, 0, -.5 * SQUEEZE, 0, (line - y) / 2 * SQUEEZE);
		mirror.drawImage(pictureOf(place, scene), 0, from, C.Canvas.width, rows, 0, 0, width, height);
		mirror.setTransform(1, 0, 0, 1, 0, 0);
		const fade = mirror.createLinearGradient(0, 0, 0, height * .045);
		fade.addColorStop(0, "rgba(0,0,0,1)");
		fade.addColorStop(1, "rgba(0,0,0,0.15)");
		mirror.globalCompositeOperation = "destination-in";
		mirror.fillStyle = fade;
		mirror.fillRect(0, 0, w, h);
		stage.ctx.globalAlpha = clamp((floor.wet ? .75 : .6) * floor.shine * strength(), 0, .9);
		if (!floor.wet) {
			stage.ctx.drawImage(mirror.canvas, x, line, width, deep);
			return;
		}
		const now = settings.motion ? CurrentTime / 1e3 : 0, own = x + (width - usual) / 2;
		for (let row = 0; row < deep; row += ROW$1) {
			const shift = (Math.sin(row * .42 - now * 2.1) + .6 * Math.sin(row * .19 + now * 1.3 + own)) * clamp(row / 30, .15, 1) * usual / 260;
			const high = Math.min(ROW$1, deep - row);
			stage.ctx.drawImage(mirror.canvas, 0, row / 2, w, high / 2, x + shift, line + row, width, high);
		}
	}
	/** People in wet and polished floors. Like shadows, from the places of the frame before. */
	function drawReflections(places, scene) {
		const { x, y, w, h } = scene.bounds;
		const { matte } = scene.floor;
		stage.ctx.save();
		stage.ctx.beginPath();
		if (matte) {
			stage.ctx.rect(x, y, clamp(matte[0] - x, 0, w), h);
			stage.ctx.rect(clamp(matte[1], x, x + w), y, clamp(x + w - matte[1], 0, w), h);
		} else stage.ctx.rect(x, y, w, h);
		stage.ctx.clip();
		for (const place of places) drawReflection(place, scene);
		stage.ctx.restore();
	}

// src/room/weather.js
	const RAIN = /* @__PURE__ */ new Set(["DystopianCity"]);
	/** Rain on stone and roofs. Between trees it sounds softer. */
	const DOWNPOUR = /* @__PURE__ */ new Set([
		"DystopianCity",
		"RainyStreetDay",
		"RainyStreetNight"
	]);
	const SNOW = /* @__PURE__ */ new Set(["ParkWinter", "StreetNight"]);
	/** Dry open ground, where the wind picks up sand. */
	const SAND = /* @__PURE__ */ new Set([
		"Desert",
		"MedinaMarket",
		"SchoolRuins",
		"SlumRuins",
		"Wagons",
		"WesternStreet"
	]);
	/** The game calls these outdoors, but there is a roof, or trees that let in single rays. */
	const DUST = /* @__PURE__ */ new Set([
		"BeachHotel1",
		"CastleHall1",
		"DeepForest",
		"ForestCave",
		"ForestPath",
		"HeavenEntrance",
		"SpookyForest",
		"Tavern1"
	]);
	/** The game's tags for rooms with walls around them. */
	const INSIDE = [
		"Indoor",
		"Asylum",
		"Pandora"
	];
	/**
	* @param {string} name the game's name for the room picture, such as MainHall
	* @param {string[]} tags what the game says about it
	* @returns {'rain' | 'snow' | 'sand' | 'dust' | null}
	*/
	function weatherOf(name, tags) {
		if (/^Rain/.test(name) || RAIN.has(name)) return "rain";
		if (/^Snow/.test(name) || SNOW.has(name)) return "snow";
		if (SAND.has(name)) return "sand";
		if (DUST.has(name) || tags.some((tag) => INSIDE.includes(tag))) return "dust";
		return null;
	}
	/** @returns {'rain' | 'downpour' | 'snow' | 'sand' | null} what the weather sounds like */
	function soundOf(name, kind) {
		if (kind === "rain" && DOWNPOUR.has(name)) return "downpour";
		return kind === "dust" ? null : kind;
	}

// src/room/air.js
/** A soft dot, given its colour as red, green and blue. */
	function dot(colour) {
		const ctx = Object.assign(document.createElement("canvas"), {
			width: 32,
			height: 32
		}).getContext("2d");
		const round = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
		round.addColorStop(0, `rgba(${colour},1)`);
		round.addColorStop(.4, `rgba(${colour},0.7)`);
		round.addColorStop(1, `rgba(${colour},0)`);
		ctx.fillStyle = round;
		ctx.fillRect(0, 0, 32, 32);
		return ctx.canvas;
	}
	const flake = dot("255,255,255"), mote = dot("255,236,205"), grain = dot("240,206,156");
	/**
	* Dust, sand, rain or snow. `near` is the layer in front of the people: fewer and fainter,
	* and fainter still behind a blindfold.
	*/
	function drawAir({ bounds: { x, y, w, h }, light, lightX, air, clear }, near) {
		if (!settings.air || !air.kind) return;
		const now = CurrentTime / 1e3, size = Math.min(w, h * 2) / 1e3, salt = near ? 7 : 1;
		const power = strength() * (near ? clear : 1);
		stage.ctx.save();
		stage.ctx.beginPath();
		stage.ctx.rect(x, y, w, h);
		stage.ctx.clip();
		if (air.kind === "rain") {
			stage.ctx.beginPath();
			for (let i = 0; i < (near ? 26 : 80); i++) {
				const turn = now * ((near ? 2.3 : 1.7) + chance(i, salt) * .5) + chance(i, salt + 1);
				const length = (near ? 46 : 26) * size;
				const px = x + chance(i + Math.floor(turn) * 13, salt + 2) * w * 1.1 - part(turn) * 34 * size, py = y - length + part(turn) * (h + length);
				stage.ctx.moveTo(px, py);
				stage.ctx.lineTo(px - length * .09, py + length);
			}
			stage.ctx.strokeStyle = "#D4E0F0";
			stage.ctx.lineWidth = (near ? 1.8 : 1.2) * size;
			stage.ctx.globalAlpha = clamp((near ? .2 : .3) * power, 0, 1);
			stage.ctx.stroke();
		} else if (air.kind === "snow") for (let i = 0; i < (near ? 16 : 70); i++) {
			const turn = now * ((near ? .13 : .075) + chance(i, salt) * .05) + chance(i, salt + 1);
			const wide = ((near ? 8 : 4) + chance(i, salt + 3) * (near ? 7 : 5)) * size;
			const px = x + part(chance(i, salt + 2) + .02 * Math.sin(now * .9 + i)) * w;
			stage.ctx.globalAlpha = clamp((near ? .45 : .75) * power, 0, 1);
			stage.ctx.drawImage(flake, px - wide / 2, y - wide + part(turn) * (h + 2 * wide), wide, wide);
		}
		else if (air.kind === "sand") {
			for (let i = 0; i < (near ? 4 : 9); i++) {
				const turn = part(now * (.03 + chance(i, salt) * .03) + chance(i, salt + 1));
				const wide = (500 + chance(i, salt + 2) * 500) * size, high = wide * (.12 + chance(i, salt + 3) * .1);
				stage.ctx.globalAlpha = clamp((near ? .1 : .26) * Math.sin(turn * Math.PI) * power, 0, 1);
				stage.ctx.drawImage(grain, x - wide + turn * (w + wide), y + h * (.66 + .33 * chance(i, salt + 4)) - high / 2, wide, high);
			}
			for (let i = 0; i < (near ? 90 : 300); i++) {
				const turn = now * ((near ? .3 : .17) + chance(i, salt) * .2) + chance(i, salt + 1);
				const long = (near ? 7 : 5) * (.6 + .8 * chance(i, salt + 3)) * size;
				const height = .25 + .75 * chance(i + Math.floor(turn) * 13, salt + 2) ** .55;
				stage.ctx.globalAlpha = clamp((near ? .55 : .75) * (.5 + .5 * chance(i, salt + 5)) * power, 0, 1);
				stage.ctx.drawImage(grain, x - long + part(turn) * (w + long), y + (height + .012 * Math.sin(now * 1.7 + i)) * h, long, (near ? 2.2 : 1.8) * size);
			}
		} else {
			stage.ctx.globalCompositeOperation = "lighter";
			const lampX = lightX ?? x + w / 2, lightY = y + light.key.y * h, bright = .6 + .4 * light.key.strength;
			for (let i = 0; i < (near ? 22 : 70); i++) {
				const px = x + part(chance(i, salt) + now * .006 * (chance(i, salt + 1) - .3) + .014 * Math.sin(now * .31 + i)) * w;
				const py = y + part(chance(i, salt + 2) - now * .007 * chance(i, salt + 3) + .012 * Math.sin(now * .23 + i * 2)) * h;
				const lit = Math.exp(-(((px - lampX) / (w * .55)) ** 2 + ((py - lightY) / (h * .6)) ** 2));
				const wide = ((near ? 7 : 4) + chance(i, salt + 4) * 5) * size;
				stage.ctx.globalAlpha = clamp((near ? .5 : .8) * (.35 + .65 * lit) * (.6 + .4 * Math.sin(now * .7 + i * 1.9)) * bright * power, 0, 1);
				stage.ctx.drawImage(mote, px - wide / 2, py - wide / 2, wide, wide);
			}
		}
		stage.ctx.restore();
	}
	const NO_AIR = {
		known: false,
		outdoors: false,
		kind: null,
		sound: null
	};
	/** What is in the air of a room picture, and whether it is one of the game's own. */
	function airOf(url) {
		const name = /^Backgrounds\/(.+)\.jpg$/.exec(url)?.[1];
		const room = name && BackgroundsList.find((entry) => entry.Name === name);
		if (!room) return NO_AIR;
		const outdoors = room.Tag.includes(BackgroundsTagOutdoor);
		const kind = weatherOf(name, room.Tag);
		return {
			known: true,
			outdoors,
			kind,
			sound: soundOf(name, kind)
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
		stage.ctx.save();
		if (settings.soft && soft && air.known) {
			const veil = veilOf(soft, image, bounds, from, to);
			stage.ctx.drawImage(veil, bounds.x, bounds.y, bounds.w, bounds.h);
		}
		if (settings.air && glow) {
			const now = CurrentTime / 1e3;
			const flicker = light.key.colour[0] > light.key.colour[2] * 1.25 && !air.outdoors ? .86 + .08 * Math.sin(now * 7.1) + .06 * Math.sin(now * 12.7 + 1) : 1;
			stage.ctx.beginPath();
			stage.ctx.rect(bounds.x, bounds.y, bounds.w, bounds.h);
			stage.ctx.clip();
			stage.ctx.globalCompositeOperation = "screen";
			stage.ctx.globalAlpha = clamp(.8 * power * flicker * light.key.strength * (1 - smooth(.12, .4, light.level)) * strength(), 0, 1);
			const k = glow.width / image.width;
			if (stage.ctx.globalAlpha > .01) stage.ctx.drawImage(glow, from[0] * k, from[1] * k, from[2] * k, from[3] * k, ...to);
		}
		stage.ctx.restore();
	}

// src/game/draw-room.js
	const CORNER = 14;
	/**
	* Right after the room picture. The game darkens, blurs and tints the room later, and with
	* it everything that is drawn here: that is how it looks right through a blindfold too.
	*/
	function drawInRoom(backdrop) {
		const { scene, people } = backdrop;
		throughBlur(scene.bounds, () => {
			if (scene.lived) drawBackdrop(backdrop);
			if (!scene.inverted) {
				if (settings.shadows) drawShadows(people, scene);
				if (settings.reflect && scene.floor) drawReflections(people, scene);
			}
			if (scene.lived) drawAir(scene, false);
		});
	}
	/** Whether we make the darkness behind a blindfold our own way. */
	const isBlindnessDrawn = (scene) => settings.light && !!scene?.lived && Player.IsBlind();
	/** After the game has darkened the room, and before anybody is in it. */
	function drawBlindness(scene, people) {
		if (!isBlindnessDrawn(scene)) return;
		const self = people.find(({ C }) => C.IsPlayer());
		drawDarkness(scene, self && {
			...seenAt(self),
			width: self.usual
		});
	}
	/** What is in the air in front of people, after the last of them. */
	function drawInFront(scene, width = 1e400) {
		if (!scene?.lived) return;
		const { ctx } = stage;
		const bounds = {
			...scene.bounds,
			w: Math.min(scene.bounds.w, width)
		};
		ctx.save();
		ctx.beginPath();
		ctx.rect(bounds.x, bounds.y, bounds.w, bounds.h);
		ctx.clip();
		if (scene.blur > 0) ctx.filter = `blur(${scene.blur}px)`;
		throughBlur(bounds, () => drawAir({
			...scene,
			bounds
		}, true));
		ctx.restore();
	}
	/** Draws a small room inside a box with slightly round corners. */
	function inBox({ x, y, w, h }, draw) {
		const { ctx } = stage;
		ctx.save();
		ctx.beginPath();
		ctx.roundRect(x, y, w, h, CORNER);
		ctx.clip();
		try {
			draw();
		} finally {
			ctx.restore();
		}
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
/** Even light from above, for people who are in no room, and for rooms we cannot read. */
	const STUDIO = {
		id: "studio",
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
	const probe$1 = Object.assign(document.createElement("canvas"), PROBE).getContext("2d", { willReadFrequently: true });
	/** The light of a room picture, or null while the picture is still loading. */
	function lightOf$1(url, image, filter) {
		const id = `${url}|${filter ?? ""}`;
		const known = rooms.get(id);
		if (known) return known;
		if (!image?.width) return null;
		let light;
		try {
			const { width, height } = probe$1.canvas;
			probe$1.clearRect(0, 0, width, height);
			probe$1.drawImage(image, 0, 0, width, height);
			if (filter) {
				probe$1.fillStyle = filter;
				probe$1.fillRect(0, 0, width, height);
			}
			light = {
				...analyse(probe$1.getImageData(0, 0, width, height).data, width, height),
				id
			};
		} catch {
			probe$1.canvas.width = PROBE.width;
			light = STUDIO;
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
		/** What is behind the people being drawn now, or null when nothing may change. */
		scene: null,
		/** The room picture, until the game has drawn it. */
		backdrop: null,
		/** The character the game is drawing now. */
		person: null,
		/** Our own settings page is showing its example. */
		preview: false,
		/** The game is drawing somebody's profile. */
		portrait: false,
		/** What can be heard in the last room picture drawn. */
		weather: null,
		/** Who stood where in the last frame, for each room picture drawn. */
		standing: nobody(),
		/** The same, being collected in this frame. */
		arriving: nobody()
	};
	/** The pages where clothes and colours are chosen. */
	const DRESSING = [
		"Appearance",
		"Crafting",
		"Shop2",
		"Wardrobe"
	];
	const isDressing = () => DRESSING.includes(CurrentScreen) || !!(CurrentCharacter && DialogMenuMode?.startsWith("color"));
	const isAllowed = () => PARTS.some(([name]) => settings[name]) && CurrentScreen !== "KinkyDungeon" && (frame.preview || !settings.plainWardrobe || !isDressing());
	/** Where there is no room, people stand in the even light of a photo studio. */
	const studio = () => ({
		light: STUDIO,
		lightX: null,
		floor: null,
		air: NO_AIR,
		bounds: {
			x: 0,
			y: 0,
			w: 2e3,
			h: 1e3
		},
		inverted: false,
		lived: false,
		dark: 1,
		clear: 1,
		blur: 0
	});
	/** Paper and plain colours. Everything else the game puts behind people is a room. */
	const PAPER = /^Backgrounds\/(Sheet|SheetWhite|White|Black|grey)\.jpg$/;
	function startFrame() {
		const where = `${CurrentScreen}|${CurrentCharacter?.MemberNumber ?? ""}`;
		stage.ctx = MainCanvas;
		Object.assign(frame, {
			running: true,
			scene: isAllowed() ? studio() : null,
			backdrop: null,
			portrait: false,
			weather: null,
			standing: frame.arriving,
			arriving: {
				where,
				rows: []
			}
		});
	}
	/**
	* The game is about to draw a room picture. Sets `frame.scene`.
	* @returns {object[]} the places of the people who stood in front of it in the last frame
	*/
	function enterScene(url, bounds, options) {
		const paper = PAPER.test(url);
		if (url && !paper) frame.weather = airOf(url).sound;
		frame.scene = isAllowed() ? studio() : null;
		if (paper || !frame.scene) return [];
		const { standing, arriving, scene } = frame;
		const people = standing.where === arriving.where ? standing.rows[arriving.rows.length]?.people ?? [] : [];
		const dark = url ? options?.darken ?? 1 : 0;
		const image = dark > 0 ? DrawGetImage(url) : null;
		if (dark > 0 && !image?.width) return [];
		const seen = Player.IsBlind() ? Math.max(dark, .25) : 1;
		Object.assign(scene, {
			air: airOf(url),
			bounds,
			inverted: !!options?.inverted,
			lived: people.length > 0 && !options?.inverted && CurrentModule !== "MiniGame",
			dark,
			clear: (options?.tints ?? []).reduce((clear, { a }) => clear * (1 - a), seen),
			blur: options?.blur ?? 0
		});
		if (!image) return people;
		const filter = (CurrentScreen === "ChatRoom" || frame.portrait) && ChatRoomIsCustomized() ? ChatRoomData?.Custom?.ImageFilter : void 0;
		const whole = RectMakeRect(0, 0, image.width, image.height);
		const [from, to] = RectFitIntoRect(whole, bounds, options?.sizeMode ?? DrawingResizeMode.FillOriginalRatio);
		/** Where on the screen a place in the picture is, given as a part of its width. */
		const across = (part) => to[0] + (part * image.width - from[0]) / from[2] * to[2];
		const floor = floorOf(url);
		scene.light = lightOf$1(url, image, filter);
		scene.lightX = across(scene.light.key.x);
		scene.floor = floor && {
			...floor,
			matte: floor.matte?.map(across)
		};
		frame.backdrop = {
			url,
			image,
			filter,
			scene,
			from,
			to,
			people
		};
		return people;
	}

// src/game/portrait.js
/** The room that the profile was opened in. */
	function roomOf() {
		const custom = DrawGetCustomBackground(Player);
		if (custom !== void 0) return custom && `Backgrounds/${custom}.jpg`;
		if (ChatRoomData) return ChatRoomGetBackgroundURL();
		const [, screen] = InformationSheetReturnScreen ?? [];
		const name = globalThis[`${screen}Background`];
		return `Backgrounds/${name && !/^(Sheet|White|Black)/.test(name) ? name : "MainHall"}.jpg`;
	}
	/** Does what the game does for a room, on a canvas of its own or in a part of the picture. */
	function drawRoom(ctx, bounds) {
		const { x, y, w, h } = bounds;
		const options = {
			blur: Player.GetBlurLevel(),
			darken: DrawGetDarkFactor(),
			tints: Player.GetTints()
		};
		const people = enterScene(roomOf(), bounds, options);
		const { backdrop, scene } = frame;
		frame.backdrop = null;
		frame.arriving.rows.push({
			people: [],
			scene
		});
		ctx.fillStyle = "#000";
		ctx.fillRect(x, y, w, h);
		if (backdrop) {
			if (options.blur > 0) ctx.filter = `blur(${options.blur}px)`;
			ctx.drawImage(backdrop.image, ...backdrop.from, ...backdrop.to);
			drawInRoom(backdrop);
			ctx.filter = "none";
			const veils = options.tints.map(({ r, g, b, a }) => `rgba(${r},${g},${b},${a})`);
			if (backdrop.filter) veils.unshift(backdrop.filter);
			for (const veil of [...veils, `rgba(0,0,0,${1 - options.darken})`]) {
				ctx.fillStyle = veil;
				ctx.fillRect(x, y, w, h);
			}
		}
		drawBlindness(scene, people);
	}
	/**
	* Draws the room, somebody in it, and what is in the air in front of them.
	* @param {CanvasRenderingContext2D} ctx the canvas that the profile has for them
	* @param {() => unknown} drawThem lets the game draw them
	*/
	function drawPortrait(ctx, drawThem) {
		const before = stage.ctx;
		const { width, height } = ctx.canvas;
		const bounds = {
			x: 0,
			y: 0,
			w: width,
			h: height
		};
		stage.ctx = ctx;
		try {
			inBox(bounds, () => {
				drawRoom(ctx, bounds);
				drawThem();
				drawInFront(frame.scene);
			});
		} finally {
			stage.ctx = before;
		}
	}

// src/game/hooks.js
	function DrawProcess(args, next) {
		startFrame();
		try {
			return next(args);
		} finally {
			frame.running = false;
			hearWeather(frame.weather);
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
		if (scene) drawBlindness(scene, people);
		return result;
	}
	function InformationSheetRun(args, next) {
		frame.portrait = !!frame.scene;
		try {
			return next(args);
		} finally {
			frame.portrait = false;
		}
	}
	function DrawCharacter$1(args, next) {
		const before = frame.person;
		const canvas = args[4]?.destCanvas;
		const draw = () => {
			frame.person = frame.running && frame.scene ? args[0] : null;
			return next(args);
		};
		try {
			if (frame.portrait && canvas) return drawPortrait(canvas, draw);
			return draw();
		} finally {
			frame.person = before;
		}
	}
	/** Every picture passes here. Two kinds are ours: the room, and somebody's finished picture. */
	function DrawImageEx$1(args, next) {
		const [source, ctx, , , options] = args;
		const { backdrop, person } = frame;
		if (backdrop && ctx === stage.ctx && source === backdrop.url) {
			frame.backdrop = null;
			const result = next(args);
			drawInRoom(backdrop);
			return result;
		}
		return person?.Canvas && options?.SourcePos && [
			person.Canvas,
			person.CanvasBlink,
			TempCanvas.canvas
		].includes(source) ? drawPerson(person, args, next) : next(args);
	}
	const isBlinking = (C) => Math.round(CurrentTime / 400) % C.BlinkFactor === 0 && !CommonPhotoMode;
	/**
	* The colours that the game has laid over somebody because your eyes are covered, and the
	* dark edge that we lay over the room.
	*/
	function veilsNow({ x, width }, scene) {
		const veils = Player.GetTints().map(({ r, g, b, a }) => `rgba(${r},${g},${b},${a})`);
		if (Player.IsBlind()) veils.unshift(`rgba(0,0,0,${1 - Math.min(CharacterGetDarkFactor(Player) * 2, 1)})`);
		const shade = isBlindnessDrawn(scene) ? shadeAt(scene, x + width / 2) : 0;
		if (shade > 0) veils.push(`rgba(0,0,0,${shade})`);
		return veils;
	}
	function drawPerson(C, args, next) {
		const [source, ctx, x, y, { Width, Height, SourcePos, Invert }] = args;
		const { scene, arriving } = frame;
		const place = {
			C,
			x,
			y,
			width: Width,
			height: Height,
			/** How wide they are without the room that addons add at the sides. */
			usual: 500 * Width / source.width,
			from: SourcePos[1],
			rows: SourcePos[3],
			flipped: !!Invert
		};
		const veiled = source === TempCanvas.canvas;
		const smoothing = ctx.imageSmoothingQuality;
		if (settings.sharp) ctx.imageSmoothingQuality = "high";
		try {
			if (ctx !== stage.ctx) return next(veiled ? args : [pictureOf(place, scene), ...args.slice(1)]);
			arriving.rows.at(-1)?.people.push(place);
			const closed = veiled ? isBlinking(C) : source === C.CanvasBlink;
			const pictures = picturesOf(place, scene, source, closed, veiled ? veilsNow(place, scene) : []);
			if (!settings.motion && pictures.length === 1) return next([pictures[0].canvas, ...args.slice(1)]);
			drawSomebody(C, pictures, place);
			return true;
		} finally {
			ctx.imageSmoothingQuality = smoothing;
		}
	}
	function ChatRoomCharacterViewLoopCharacters(args, next) {
		const before = frame.arriving.rows.length;
		const result = next(args);
		if (frame.running) for (const { scene } of frame.arriving.rows.slice(before)) drawInFront(scene);
		return result;
	}
	function DialogDraw(args, next) {
		const result = next(args);
		for (const { scene } of frame.arriving.rows) drawInFront(scene, 1e3);
		return result;
	}
	function CommonDrawAppearanceBuild([C, draw], next) {
		return next([C, noteLayers(C, draw)]);
	}
	function CharacterAppearanceBuildCanvas$1(args, next) {
		return rebuild(args[0], () => next(args));
	}
	const HOOKS = {
		DrawProcess,
		DrawRoomBackground: DrawRoomBackground$1,
		InformationSheetRun,
		DrawCharacter: DrawCharacter$1,
		DrawImageEx: DrawImageEx$1,
		ChatRoomCharacterViewLoopCharacters,
		DialogDraw,
		CommonDrawAppearanceBuild,
		CharacterAppearanceBuildCanvas: CharacterAppearanceBuildCanvas$1
	};
	function installHooks(mod) {
		for (const name in HOOKS) mod.hookFunction(name, 0, HOOKS[name]);
	}

// src/look/palette.js
	const INK = "#EEF1FB";
	/** Words that are there to be read, not to be pressed. */
	const SOFT = "#B3BCD6";
	const MUTED = "#8E98B8";
	const VIOLET = "#8B5CF6";
	const LIGHT_VIOLET = "#A78BFA";
	const PALE_VIOLET = "#C9BBFF";
	const TEAL = "#5EEAD4";
	/** Colours that say something, by name. */
	const SIGNALS = {
		success: "#5EEAD4",
		amber: "#FCD34D",
		danger: "#FCA5A5",
		rose: "#F9A8D4"
	};
	const LINE = "rgba(238,241,251,0.16)";
	/** The soft darkness behind hints, and behind words that lie on a picture. */
	const HINT = "rgba(9,11,20,0.94)";
	const SEAT = "rgba(9,11,20,0.66)";
	/**
	* How something to press looks. It has no box: its words have a colour, and there can be
	* soft light behind it.
	* @typedef {{ ink: string, icon?: string, light?: string }} Face
	*/
	const violet = (a) => `rgba(139,92,246,${a})`;
	/** @type {Record<string, Face>} */
	const FACES = {
		rest: { ink: INK },
		chosen: {
			ink: PALE_VIOLET,
			icon: PALE_VIOLET,
			light: violet(.5)
		},
		off: {
			ink: "rgba(142,152,184,0.62)",
			icon: "rgba(142,152,184,0.5)"
		},
		/** A place to press on something that is drawn there already. */
		clear: { ink: INK }
	};
	/** The soft light under the mouse. */
	const GLOW = violet(.66);
	/** The face of a button in a colour of its own, such as red for "not now". */
	const tinted = ({ r, g, b }) => ({
		ink: INK,
		light: `rgba(${r},${g},${b},0.42)`
	});

// src/look/colours.js
	let probe = null;
	const known = /* @__PURE__ */ new Map();
	/** Red, green, blue (0 to 255) and how solid (0 to 1) any colour is that a browser knows. */
	function rgba(color) {
		let found = known.get(color);
		if (found) return found;
		probe ??= document.createElement("canvas").getContext("2d");
		probe.fillStyle = "#000";
		probe.fillStyle = color;
		const text = probe.fillStyle;
		const [r, g, b, a = 1] = text.startsWith("#") ? [
			1,
			3,
			5
		].map((i) => parseInt(text.slice(i, i + 2), 16)) : text.match(/[\d.]+/g).map(Number);
		found = {
			r,
			g,
			b,
			a
		};
		if (known.size > 2e3) known.clear();
		known.set(color, found);
		return found;
	}
	const linear = (v) => v / 255 <= .04045 ? v / 255 / 12.92 : ((v / 255 + .055) / 1.055) ** 2.4;
	/** How bright a colour is to the eye, from 0 to 1. */
	const brightness = ({ r, g, b }) => .2126 * linear(r) + .7152 * linear(g) + .0722 * linear(b);
	const isGrey = ({ r, g, b }) => Math.max(r, g, b) - Math.min(r, g, b) < 34;
	/** The brightness from which text can be read well on our dark glass. */
	const READABLE = .27;
	/** A text colour for dark glass: the same one when it can be read there. */
	function readable(color) {
		const c = rgba(color);
		const light = brightness(c);
		if (light >= READABLE || c.a === 0) return color;
		if (isGrey(c)) return light < .12 ? INK : MUTED;
		for (let part = .15; part < 1; part += .1) {
			const mixed = {
				r: 0,
				g: 0,
				b: 0
			};
			for (const k in mixed) mixed[k] = Math.round(c[k] + (255 - c[k]) * part);
			if (brightness(mixed) >= READABLE) return `rgb(${mixed.r},${mixed.g},${mixed.b})`;
		}
		return INK;
	}
	const isLight = (color) => brightness(rgba(color)) > .5;
	const isDark = (color) => brightness(rgba(color)) < .03;
	/** Whether this is white, or as good as white: the colour of paper. */
	const isPaper = (color) => {
		const c = rgba(color);
		return isGrey(c) && c.a > .9 && brightness(c) > .6;
	};
	/** Whether a button of this colour shows the colour itself, as in a paint box. */
	const isColourful = (color) => !isGrey(rgba(color)) && rgba(color).a > 0;
	/** @returns {import('./palette.js').Face} the face for a button that the game gives this colour */
	function faceFor(color) {
		const c = rgba(color);
		if (c.a === 0) return FACES.clear;
		if (isGrey(c)) {
			const light = brightness(c);
			return light > .72 || light < .03 ? FACES.rest : FACES.off;
		}
		return c.b > 150 && c.g > 130 && c.r < c.g && c.g - c.r > 34 ? FACES.chosen : tinted(c);
	}

// icons
	var icons_default = {
		"adjustments": {
			"filled": true,
			"paths": [
				"M6 3a1 1 0 0 1 .993 .883l.007 .117v3.171a3.001 3.001 0 0 1 0 5.658v7.171a1 1 0 0 1 -1.993 .117l-.007 -.117v-7.17a3.002 3.002 0 0 1 -1.995 -2.654l-.005 -.176l.005 -.176a3.002 3.002 0 0 1 1.995 -2.654v-3.17a1 1 0 0 1 1 -1z",
				"M12 3a1 1 0 0 1 .993 .883l.007 .117v9.171a3.001 3.001 0 0 1 0 5.658v1.171a1 1 0 0 1 -1.993 .117l-.007 -.117v-1.17a3.002 3.002 0 0 1 -1.995 -2.654l-.005 -.176l.005 -.176a3.002 3.002 0 0 1 1.995 -2.654v-9.17a1 1 0 0 1 1 -1z",
				"M18 3a1 1 0 0 1 .993 .883l.007 .117v.171a3.001 3.001 0 0 1 0 5.658v10.171a1 1 0 0 1 -1.993 .117l-.007 -.117v-10.17a3.002 3.002 0 0 1 -1.995 -2.654l-.005 -.176l.005 -.176a3.002 3.002 0 0 1 1.995 -2.654v-.17a1 1 0 0 1 1 -1z"
			]
		},
		"alert-triangle": {
			"filled": true,
			"paths": ["M12 1.67c.955 0 1.845 .467 2.39 1.247l.105 .16l8.114 13.548a2.914 2.914 0 0 1 -2.307 4.363l-.195 .008h-16.225a2.914 2.914 0 0 1 -2.582 -4.2l.099 -.185l8.11 -13.538a2.914 2.914 0 0 1 2.491 -1.403zm.01 13.33l-.127 .007a1 1 0 0 0 0 1.986l.117 .007l.127 -.007a1 1 0 0 0 0 -1.986l-.117 -.007zm-.01 -7a1 1 0 0 0 -.993 .883l-.007 .117v4l.007 .117a1 1 0 0 0 1.986 0l.007 -.117v-4l-.007 -.117a1 1 0 0 0 -.993 -.883z"]
		},
		"arrow-back-up": {
			"filled": false,
			"paths": ["M9 14l-4 -4l4 -4", "M5 10h11a4 4 0 1 1 0 8h-1"]
		},
		"arrow-down": {
			"filled": false,
			"paths": [
				"M12 5l0 14",
				"M18 13l-6 6",
				"M6 13l6 6"
			]
		},
		"arrow-left": {
			"filled": false,
			"paths": [
				"M5 12l14 0",
				"M5 12l6 6",
				"M5 12l6 -6"
			]
		},
		"arrow-right": {
			"filled": false,
			"paths": [
				"M5 12l14 0",
				"M13 18l6 -6",
				"M13 6l6 6"
			]
		},
		"arrow-up": {
			"filled": false,
			"paths": [
				"M12 5l0 14",
				"M18 11l-6 -6",
				"M6 11l6 -6"
			]
		},
		"asterisk": {
			"filled": false,
			"paths": [
				"M12 12l8 -4.5",
				"M12 12v9",
				"M12 12l-8 -4.5",
				"M12 12l8 4.5",
				"M12 3v9",
				"M12 12l-8 4.5"
			]
		},
		"ball-tennis": {
			"filled": false,
			"paths": [
				"M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0",
				"M6 5.3a9 9 0 0 1 0 13.4",
				"M18 5.3a9 9 0 0 0 0 13.4"
			]
		},
		"bed": {
			"filled": true,
			"paths": ["M3 6a1 1 0 0 1 .993 .883l.007 .117v6h6v-5a1 1 0 0 1 .883 -.993l.117 -.007h8a3 3 0 0 1 2.995 2.824l.005 .176v8a1 1 0 0 1 -1.993 .117l-.007 -.117v-3h-16v3a1 1 0 0 1 -1.993 .117l-.007 -.117v-11a1 1 0 0 1 1 -1z", "M7 8a2 2 0 1 1 -1.995 2.15l-.005 -.15l.005 -.15a2 2 0 0 1 1.995 -1.85z"]
		},
		"bell-ringing": {
			"filled": true,
			"paths": [
				"M17.451 2.344a1 1 0 0 1 1.41 -.099a12.05 12.05 0 0 1 3.048 4.064a1 1 0 1 1 -1.818 .836a10.05 10.05 0 0 0 -2.54 -3.39a1 1 0 0 1 -.1 -1.41z",
				"M5.136 2.245a1 1 0 0 1 1.312 1.51a10.05 10.05 0 0 0 -2.54 3.39a1 1 0 1 1 -1.817 -.835a12.05 12.05 0 0 1 3.045 -4.065z",
				"M14.235 19c.865 0 1.322 1.024 .745 1.668a3.992 3.992 0 0 1 -2.98 1.332a3.992 3.992 0 0 1 -2.98 -1.332c-.552 -.616 -.158 -1.579 .634 -1.661l.11 -.006h4.471z",
				"M12 2c1.358 0 2.506 .903 2.875 2.141l.046 .171l.008 .043a8.013 8.013 0 0 1 4.024 6.069l.028 .287l.019 .289v2.931l.021 .136a3 3 0 0 0 1.143 1.847l.167 .117l.162 .099c.86 .487 .56 1.766 -.377 1.864l-.116 .006h-16c-1.028 0 -1.387 -1.364 -.493 -1.87a3 3 0 0 0 1.472 -2.063l.021 -.143l.001 -2.97a8 8 0 0 1 3.821 -6.454l.248 -.146l.01 -.043a3.003 3.003 0 0 1 2.562 -2.29l.182 -.017l.176 -.004z"
			]
		},
		"bell": {
			"filled": true,
			"paths": ["M14.235 19c.865 0 1.322 1.024 .745 1.668a3.992 3.992 0 0 1 -2.98 1.332a3.992 3.992 0 0 1 -2.98 -1.332c-.552 -.616 -.158 -1.579 .634 -1.661l.11 -.006h4.471z", "M12 2c1.358 0 2.506 .903 2.875 2.141l.046 .171l.008 .043a8.013 8.013 0 0 1 4.024 6.069l.028 .287l.019 .289v2.931l.021 .136a3 3 0 0 0 1.143 1.847l.167 .117l.162 .099c.86 .487 .56 1.766 -.377 1.864l-.116 .006h-16c-1.028 0 -1.387 -1.364 -.493 -1.87a3 3 0 0 0 1.472 -2.063l.021 -.143l.001 -2.97a8 8 0 0 1 3.821 -6.454l.248 -.146l.01 -.043a3.003 3.003 0 0 1 2.562 -2.29l.182 -.017l.176 -.004z"]
		},
		"brush-off": {
			"filled": false,
			"paths": [
				"M3 17a4 4 0 1 1 4 4h-4v-4",
				"M21 3a16 16 0 0 0 -9.309 4.704m-1.795 2.212a15.993 15.993 0 0 0 -1.696 3.284",
				"M21 3a16 16 0 0 1 -4.697 9.302m-2.195 1.786a15.993 15.993 0 0 1 -3.308 1.712",
				"M3 3l18 18"
			]
		},
		"brush": {
			"filled": false,
			"paths": [
				"M3 21v-4a4 4 0 1 1 4 4h-4",
				"M21 3a16 16 0 0 0 -12.8 10.2",
				"M21 3a16 16 0 0 1 -10.2 12.8",
				"M10.6 9a9 9 0 0 1 4.4 4.4"
			]
		},
		"building-castle": {
			"filled": false,
			"paths": ["M15 19v-2a3 3 0 0 0 -6 0v2a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-14h4v3h3v-3h4v3h3v-3h4v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1", "M3 11l18 0"]
		},
		"building-hospital": {
			"filled": false,
			"paths": [
				"M3 21l18 0",
				"M5 21v-16a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v16",
				"M9 21v-4a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v4",
				"M10 9l4 0",
				"M12 7l0 4"
			]
		},
		"bulb": {
			"filled": true,
			"paths": [
				"M4 11a1 1 0 0 1 .117 1.993l-.117 .007h-1a1 1 0 0 1 -.117 -1.993l.117 -.007h1z",
				"M12 2a1 1 0 0 1 .993 .883l.007 .117v1a1 1 0 0 1 -1.993 .117l-.007 -.117v-1a1 1 0 0 1 1 -1z",
				"M21 11a1 1 0 0 1 .117 1.993l-.117 .007h-1a1 1 0 0 1 -.117 -1.993l.117 -.007h1z",
				"M4.893 4.893a1 1 0 0 1 1.32 -.083l.094 .083l.7 .7a1 1 0 0 1 -1.32 1.497l-.094 -.083l-.7 -.7a1 1 0 0 1 0 -1.414z",
				"M17.693 4.893a1 1 0 0 1 1.497 1.32l-.083 .094l-.7 .7a1 1 0 0 1 -1.497 -1.32l.083 -.094l.7 -.7z",
				"M14 18a1 1 0 0 1 1 1a3 3 0 0 1 -6 0a1 1 0 0 1 .883 -.993l.117 -.007h4z",
				"M12 6a6 6 0 0 1 3.6 10.8a1 1 0 0 1 -.471 .192l-.129 .008h-6a1 1 0 0 1 -.6 -.2a6 6 0 0 1 3.6 -10.8z"
			]
		},
		"cake": {
			"filled": false,
			"paths": [
				"M3 20h18v-8a3 3 0 0 0 -3 -3h-12a3 3 0 0 0 -3 3v8",
				"M3 14.803c.312 .135 .654 .204 1 .197a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1c.35 .007 .692 -.062 1 -.197",
				"M12 4l1.465 1.638a2 2 0 1 1 -3.015 .099l1.55 -1.737"
			]
		},
		"camera": {
			"filled": true,
			"paths": ["M15 3a2 2 0 0 1 1.995 1.85l.005 .15a1 1 0 0 0 .883 .993l.117 .007h1a3 3 0 0 1 2.995 2.824l.005 .176v9a3 3 0 0 1 -2.824 2.995l-.176 .005h-14a3 3 0 0 1 -2.995 -2.824l-.005 -.176v-9a3 3 0 0 1 2.824 -2.995l.176 -.005h1a1 1 0 0 0 1 -1a2 2 0 0 1 1.85 -1.995l.15 -.005h6zm-3 7a3 3 0 0 0 -2.985 2.698l-.011 .152l-.004 .15l.004 .15a3 3 0 1 0 2.996 -3.15z"]
		},
		"cards": {
			"filled": true,
			"paths": [
				"M10.348 3.169l-7.15 3.113a2 2 0 0 0 -1.03 2.608l4.92 11.895a1.96 1.96 0 0 0 2.59 1.063l7.142 -3.11a2.002 2.002 0 0 0 1.036 -2.611l-4.92 -11.894a1.96 1.96 0 0 0 -2.588 -1.064z",
				"M16 3a2 2 0 0 1 1.995 1.85l.005 .15v3.5a1 1 0 0 1 -1.993 .117l-.007 -.117v-3.5h-1a1 1 0 0 1 -.117 -1.993l.117 -.007h1z",
				"M19.08 5.61a1 1 0 0 1 1.31 -.53c.257 .108 .505 .21 .769 .314a2 2 0 0 1 1.114 2.479l-.056 .146l-2.298 5.374a1 1 0 0 1 -1.878 -.676l.04 -.11l2.296 -5.371l-.366 -.148l-.402 -.167a1 1 0 0 1 -.53 -1.312z"
			]
		},
		"check": {
			"filled": false,
			"paths": ["M5 12l5 5l10 -10"]
		},
		"checkbox": {
			"filled": false,
			"paths": ["M9 11l3 3l8 -8", "M20 12v6a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h9"]
		},
		"chess": {
			"filled": true,
			"paths": ["M12 2a4 4 0 0 1 4 4a5.03 5.03 0 0 1 -.438 2.001l.438 -.001a1 1 0 0 1 .117 1.993l-.117 .007h-1.263l1.24 5.79a1 1 0 0 1 -.747 1.184l-.113 .02l-.117 .006h-6a1 1 0 0 1 -.996 -1.093l.018 -.117l1.24 -5.79h-1.262a1 1 0 0 1 -.117 -1.993l.117 -.007h.438a5.154 5.154 0 0 1 -.412 -1.525l-.02 -.259l-.006 -.216a4 4 0 0 1 4 -4z", "M18 18h-12a1 1 0 0 0 -1 1a2 2 0 0 0 2 2h10a2 2 0 0 0 1.987 -1.768l.011 -.174a1 1 0 0 0 -.998 -1.058z"]
		},
		"chevron-down": {
			"filled": false,
			"paths": ["M6 9l6 6l6 -6"]
		},
		"chevron-left": {
			"filled": false,
			"paths": ["M15 6l-6 6l6 6"]
		},
		"chevron-right": {
			"filled": false,
			"paths": ["M9 6l6 6l-6 6"]
		},
		"chevron-up": {
			"filled": false,
			"paths": ["M6 15l6 -6l6 6"]
		},
		"chevrons-left": {
			"filled": false,
			"paths": ["M11 7l-5 5l5 5", "M17 7l-5 5l5 5"]
		},
		"chevrons-right": {
			"filled": false,
			"paths": ["M7 7l5 5l-5 5", "M13 7l5 5l-5 5"]
		},
		"circle-check": {
			"filled": true,
			"paths": ["M17 3.34a10 10 0 1 1 -14.995 8.984l-.005 -.324l.005 -.324a10 10 0 0 1 14.995 -8.336zm-1.293 5.953a1 1 0 0 0 -1.32 -.083l-.094 .083l-3.293 3.292l-1.293 -1.292l-.094 -.083a1 1 0 0 0 -1.403 1.403l.083 .094l2 2l.094 .083a1 1 0 0 0 1.226 0l.094 -.083l4 -4l.083 -.094a1 1 0 0 0 -.083 -1.32z"]
		},
		"circle-x": {
			"filled": true,
			"paths": ["M17 3.34a10 10 0 1 1 -14.995 8.984l-.005 -.324l.005 -.324a10 10 0 0 1 14.995 -8.336zm-6.489 5.8a1 1 0 0 0 -1.218 1.567l1.292 1.293l-1.292 1.293l-.083 .094a1 1 0 0 0 1.497 1.32l1.293 -1.292l1.293 1.292l.094 .083a1 1 0 0 0 1.32 -1.497l-1.292 -1.293l1.292 -1.293l.083 -.094a1 1 0 0 0 -1.497 -1.32l-1.293 1.292l-1.293 -1.292l-.094 -.083z"]
		},
		"clipboard": {
			"filled": true,
			"paths": ["M17.997 4.17a3 3 0 0 1 2.003 2.83v12a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-12a3 3 0 0 1 2.003 -2.83a4 4 0 0 0 3.997 3.83h4a4 4 0 0 0 3.98 -3.597zm-3.997 -2.17a2 2 0 1 1 0 4h-4a2 2 0 1 1 0 -4z"]
		},
		"code": {
			"filled": false,
			"paths": [
				"M7 8l-4 4l4 4",
				"M17 8l4 4l-4 4",
				"M14 4l-4 16"
			]
		},
		"coffee": {
			"filled": false,
			"paths": [
				"M3 14c.83 .642 2.077 1.017 3.5 1c1.423 .017 2.67 -.358 3.5 -1c.83 -.642 2.077 -1.017 3.5 -1c1.423 -.017 2.67 .358 3.5 1",
				"M8 3a2.4 2.4 0 0 0 -1 2a2.4 2.4 0 0 0 1 2",
				"M12 3a2.4 2.4 0 0 0 -1 2a2.4 2.4 0 0 0 1 2",
				"M3 10h14v5a6 6 0 0 1 -6 6h-2a6 6 0 0 1 -6 -6v-5",
				"M16.746 16.726a3 3 0 1 0 .252 -5.555"
			]
		},
		"coin": {
			"filled": true,
			"paths": ["M17 3.34a10 10 0 1 1 -15 8.66l.005 -.324a10 10 0 0 1 14.995 -8.336zm-5 2.66a1 1 0 0 0 -1 1a3 3 0 1 0 0 6v2a1.024 1.024 0 0 1 -.866 -.398l-.068 -.101a1 1 0 0 0 -1.732 .998a3 3 0 0 0 2.505 1.5h.161a1 1 0 0 0 .883 .994l.117 .007a1 1 0 0 0 1 -1l.176 -.005a3 3 0 0 0 -.176 -5.995v-2c.358 -.012 .671 .14 .866 .398l.068 .101a1 1 0 0 0 1.732 -.998a3 3 0 0 0 -2.505 -1.501h-.161a1 1 0 0 0 -1 -1zm1 7a1 1 0 0 1 0 2v-2zm-2 -4v2a1 1 0 0 1 0 -2z"]
		},
		"copy": {
			"filled": true,
			"paths": ["M20.926 7.074a3.67 3.67 0 0 1 1.074 2.593v8.666a3.667 3.667 0 0 1 -3.667 3.667h-8.666a3.667 3.667 0 0 1 -3.667 -3.667v-8.666q 0 -.053 .005 -.102a3.66 3.66 0 0 1 3.662 -3.565h8.666c.973 0 1.905 .386 2.593 1.074", "M17.374 3.514a1 1 0 1 1 -1.748 .972c-.221 -.398 -.342 -.486 -.626 -.486h-10c-.548 0 -1 .452 -1 1v9.998c0 .36 .194 .692 .507 .87a1 1 0 1 1 -.99 1.738a3 3 0 0 1 -1.517 -2.606v-10c0 -1.652 1.348 -3 3 -3h10c1.094 0 1.828 .533 2.374 1.514"]
		},
		"crown": {
			"filled": true,
			"paths": ["M19 19h-14c-.5 0 -.9 -.3 -1 -.8l-2 -10c0 -.4 .1 -.8 .5 -1.1c.4 -.2 .8 -.2 1.1 0l4.1 3.3l3.4 -5.1c.4 -.6 1.3 -.6 1.7 0l3.4 5.1l4.1 -3.3c.3 -.3 .8 -.3 1.1 0c.4 .2 .5 .6 .5 1.1l-2 10c0 .5 -.5 .8 -1 .8z"]
		},
		"device-floppy": {
			"filled": true,
			"paths": ["M16 3a1 1 0 0 1 .707 .293l4 4a1 1 0 0 1 .293 .707v10a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12a3 3 0 0 1 3 -3h1v4a1 1 0 0 0 .883 .993l.117 .007h6a1 1 0 0 0 1 -1v-4zm-4 8a2.995 2.995 0 0 0 -2.995 2.898a1 1 0 0 0 -.005 .102a3 3 0 1 0 3 -3m1 -8v3h-4v-3z"]
		},
		"device-gamepad-2": {
			"filled": true,
			"paths": ["M15.5 4a6 6 0 0 1 5.945 5.187l1.532 7.883a3.3 3.3 0 0 1 -5.632 2.903l-3.776 -3.974l-3.14 .001l-3.719 3.916a3.3 3.3 0 0 1 -5.629 -2.92l1.634 -8.173a6 6 0 0 1 5.885 -4.823zm-7.5 3a1 1 0 0 0 -1 1v1h-1a1 1 0 1 0 0 2h1v1a1 1 0 0 0 2 0v-1h1a1 1 0 0 0 0 -2h-1v-1a1 1 0 0 0 -1 -1m10 2h-4a1 1 0 0 0 0 2h4a1 1 0 0 0 0 -2"]
		},
		"device-remote": {
			"filled": true,
			"paths": ["M15 2a3 3 0 0 1 3 3v14a3 3 0 0 1 -3 3h-6a3 3 0 0 1 -3 -3v-14a3 3 0 0 1 3 -3h2v1a1 1 0 0 0 .883 .993l.117 .007a1 1 0 0 0 1 -1v-1zm-5 15a1 1 0 0 0 -1 1l.007 .127a1 1 0 0 0 1.993 -.117l-.007 -.127a1 1 0 0 0 -.993 -.883m4 0a1 1 0 0 0 -1 1l.007 .127a1 1 0 0 0 1.993 -.117l-.007 -.127a1 1 0 0 0 -.993 -.883m-4 -3a1 1 0 0 0 -1 1l.007 .127a1 1 0 0 0 1.993 -.117l-.007 -.127a1 1 0 0 0 -.993 -.883m4 0a1 1 0 0 0 -1 1l.007 .127a1 1 0 0 0 1.993 -.117l-.007 -.127a1 1 0 0 0 -.993 -.883m-2 -7a3 3 0 0 0 -2.995 2.824l-.005 .176a3 3 0 1 0 3 -3"]
		},
		"dice-5": {
			"filled": true,
			"paths": ["M18.333 2c1.96 0 3.56 1.537 3.662 3.472l.005 .195v12.666c0 1.96 -1.537 3.56 -3.472 3.662l-.195 .005h-12.666a3.667 3.667 0 0 1 -3.662 -3.472l-.005 -.195v-12.666c0 -1.96 1.537 -3.56 3.472 -3.662l.195 -.005h12.666zm-2.833 12a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0 -3m-7 0a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0 -3m3.5 -3.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0 -3m-3.5 -3.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0 -3m7 0a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0 -3"]
		},
		"door-enter": {
			"filled": false,
			"paths": [
				"M13 12v.01",
				"M3 21h18",
				"M5 21v-16a2 2 0 0 1 2 -2h6m4 10.5v7.5",
				"M21 7h-7m3 -3l-3 3l3 3"
			]
		},
		"door-exit": {
			"filled": false,
			"paths": [
				"M13 12v.01",
				"M3 21h18",
				"M5 21v-16a2 2 0 0 1 2 -2h7.5m2.5 10.5v7.5",
				"M14 7h7m-3 -3l3 3l-3 3"
			]
		},
		"download": {
			"filled": false,
			"paths": [
				"M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2",
				"M7 11l5 5l5 -5",
				"M12 4l0 12"
			]
		},
		"ear": {
			"filled": false,
			"paths": ["M6 10a7 7 0 1 1 13 3.6a10 10 0 0 1 -2 2a8 8 0 0 0 -2 3a4.5 4.5 0 0 1 -6.8 1.4", "M10 10a3 3 0 1 1 5 2.2"]
		},
		"eraser": {
			"filled": false,
			"paths": ["M19 20h-10.5l-4.21 -4.3a1 1 0 0 1 0 -1.41l10 -10a1 1 0 0 1 1.41 0l5 5a1 1 0 0 1 0 1.41l-9.2 9.3", "M18 13.3l-6.3 -6.3"]
		},
		"eye-closed": {
			"filled": false,
			"paths": [
				"M21 9c-2.4 2.667 -5.4 4 -9 4c-3.6 0 -6.6 -1.333 -9 -4",
				"M3 15l2.5 -3.8",
				"M21 14.976l-2.492 -3.776",
				"M9 17l.5 -4",
				"M15 17l-.5 -4"
			]
		},
		"eye-off": {
			"filled": false,
			"paths": [
				"M10.585 10.587a2 2 0 0 0 2.829 2.828",
				"M16.681 16.673a8.717 8.717 0 0 1 -4.681 1.327c-3.6 0 -6.6 -2 -9 -6c1.272 -2.12 2.712 -3.678 4.32 -4.674m2.86 -1.146a9.055 9.055 0 0 1 1.82 -.18c3.6 0 6.6 2 9 6c-.666 1.11 -1.379 2.067 -2.138 2.87",
				"M3 3l18 18"
			]
		},
		"eye": {
			"filled": true,
			"paths": ["M12 4c4.29 0 7.863 2.429 10.665 7.154l.22 .379l.045 .1l.03 .083l.014 .055l.014 .082l.011 .1v.11l-.014 .111a.992 .992 0 0 1 -.026 .11l-.039 .108l-.036 .075l-.016 .03c-2.764 4.836 -6.3 7.38 -10.555 7.499l-.313 .004c-4.396 0 -8.037 -2.549 -10.868 -7.504a1 1 0 0 1 0 -.992c2.831 -4.955 6.472 -7.504 10.868 -7.504zm0 5a3 3 0 1 0 0 6a3 3 0 0 0 0 -6"]
		},
		"file-export": {
			"filled": false,
			"paths": ["M14 3v4a1 1 0 0 0 1 1h4", "M11.5 21h-4.5a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v5m-5 6h7m-3 -3l3 3l-3 3"]
		},
		"file-import": {
			"filled": false,
			"paths": ["M14 3v4a1 1 0 0 0 1 1h4", "M5 13v-8a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2h-5.5m-9.5 -2h7m-3 -3l3 3l-3 3"]
		},
		"flower": {
			"filled": true,
			"paths": ["M12 1a4 4 0 0 1 4 4l-.002 .055l.03 -.018a3.97 3.97 0 0 1 2.79 -.455l.237 .056a3.97 3.97 0 0 1 2.412 1.865a4.01 4.01 0 0 1 -1.455 5.461l-.068 .036l.071 .039a4.01 4.01 0 0 1 1.555 5.27l-.101 .186a3.97 3.97 0 0 1 -5.441 1.468l-.03 -.02l.002 .057a4 4 0 0 1 -3.8 3.995l-.2 .005a4 4 0 0 1 -4 -4l.001 -.056l-.029 .019a3.97 3.97 0 0 1 -2.79 .456l-.236 -.056a3.97 3.97 0 0 1 -2.413 -1.865a4.01 4.01 0 0 1 1.453 -5.46l.07 -.038l-.071 -.038a4.01 4.01 0 0 1 -1.555 -5.27l.1 -.187a3.97 3.97 0 0 1 5.444 -1.468l.026 .018v-.055a4 4 0 0 1 3.8 -3.995zm0 8a3 3 0 1 0 0 6a3 3 0 0 0 0 -6"]
		},
		"focus-2": {
			"filled": true,
			"paths": [
				"M11.5 12a.5 .5 0 1 0 1 0a.5 .5 0 1 0 -1 0",
				"M5 12a7 7 0 1 0 14 0a7 7 0 1 0 -14 0",
				"M12 3l0 2",
				"M3 12l2 0",
				"M12 19l0 2",
				"M19 12l2 0"
			]
		},
		"gauge": {
			"filled": true,
			"paths": ["M17 3.34a10 10 0 1 1 -14.995 8.984l-.005 -.324l.005 -.324a10 10 0 0 1 14.995 -8.336zm-.293 3.953a1 1 0 0 0 -1.414 0l-2.59 2.59l-.083 .094l-.068 .1a2.001 2.001 0 0 0 -2.547 1.774l-.005 .149l.005 .15a2 2 0 1 0 3.917 -.701a.968 .968 0 0 0 .195 -.152l2.59 -2.59l.083 -.094a1 1 0 0 0 -.083 -1.32zm-4.707 -1.293a6 6 0 0 0 -6 6a1 1 0 0 0 2 0a4 4 0 0 1 4 -4a1 1 0 0 0 0 -2z"]
		},
		"gavel": {
			"filled": false,
			"paths": [
				"M13 10l7.383 7.418c.823 .82 .823 2.148 0 2.967a2.11 2.11 0 0 1 -2.976 0l-7.407 -7.385",
				"M6 9l4 4",
				"M13 10l-4 -4",
				"M3 21h7",
				"M6.793 15.793l-3.586 -3.586a1 1 0 0 1 0 -1.414l2.293 -2.293l.5 .5l3 -3l-.5 -.5l2.293 -2.293a1 1 0 0 1 1.414 0l3.586 3.586a1 1 0 0 1 0 1.414l-2.293 2.293l-.5 -.5l-3 3l.5 .5l-2.293 2.293a1 1 0 0 1 -1.414 0"
			]
		},
		"gender-bigender": {
			"filled": false,
			"paths": [
				"M7 11a4 4 0 1 0 8 0a4 4 0 1 0 -8 0",
				"M19 3l-5 5",
				"M15 3h4v4",
				"M11 16v6",
				"M8 19h6"
			]
		},
		"gender-female": {
			"filled": false,
			"paths": [
				"M7 9a5 5 0 1 0 10 0a5 5 0 1 0 -10 0",
				"M12 14v7",
				"M9 18h6"
			]
		},
		"gender-male": {
			"filled": false,
			"paths": [
				"M5 14a5 5 0 1 0 10 0a5 5 0 1 0 -10 0",
				"M19 5l-5.4 5.4",
				"M19 5h-5",
				"M19 5v5"
			]
		},
		"ghost": {
			"filled": true,
			"paths": ["M12 3a8 8 0 0 1 7.996 7.75l.004 .25l-.001 6.954l.01 .103a2.78 2.78 0 0 1 -1.468 2.618l-.163 .08c-1.053 .475 -2.283 .248 -3.129 -.593l-.137 -.146a.65 .65 0 0 0 -1.024 0a2.65 2.65 0 0 1 -4.176 0a.65 .65 0 0 0 -.512 -.25c-.2 0 -.389 .092 -.55 .296a2.78 2.78 0 0 1 -4.859 -2.005l.008 -.091l.001 -6.966l.004 -.25a8 8 0 0 1 7.996 -7.75zm2.82 10.429a1 1 0 0 0 -1.391 -.25a2.5 2.5 0 0 1 -2.858 0a1 1 0 0 0 -1.142 1.642a4.5 4.5 0 0 0 5.142 0a1 1 0 0 0 .25 -1.392zm-4.81 -4.429l-.127 .007a1 1 0 0 0 .117 1.993l.127 -.007a1 1 0 0 0 -.117 -1.993zm4 0l-.127 .007a1 1 0 0 0 .117 1.993l.127 -.007a1 1 0 0 0 -.117 -1.993z"]
		},
		"grid-pattern": {
			"filled": true,
			"paths": ["M18 3a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12a3 3 0 0 1 3 -3zm-4 4a1 1 0 0 0 -1 1v1h-2v-1a1 1 0 0 0 -.883 -.993l-.117 -.007a1 1 0 0 0 -1 1v1h-1a1 1 0 0 0 -.993 .883l-.007 .117a1 1 0 0 0 1 1h1v2h-1a1 1 0 0 0 -.993 .883l-.007 .117a1 1 0 0 0 1 1h1v1a1 1 0 0 0 .883 .993l.117 .007a1 1 0 0 0 1 -1v-1h2v1a1 1 0 0 0 .883 .993l.117 .007a1 1 0 0 0 1 -1v-1h1a1 1 0 0 0 .993 -.883l.007 -.117a1 1 0 0 0 -1 -1h-1v-2h1a1 1 0 0 0 .993 -.883l.007 -.117a1 1 0 0 0 -1 -1h-1v-1a1 1 0 0 0 -.883 -.993zm-1 4v2h-2v-2z"]
		},
		"hammer-off": {
			"filled": false,
			"paths": [
				"M10.698 10.72l-6.668 6.698a2.091 2.091 0 0 0 0 2.967a2.11 2.11 0 0 0 2.976 0l6.696 -6.676",
				"M18.713 14.702l2 -2a1 1 0 0 0 0 -1.414l-7.586 -7.586a1 1 0 0 0 -1.414 0l-2 2",
				"M3 3l18 18"
			]
		},
		"hammer": {
			"filled": false,
			"paths": ["M11.414 10l-7.383 7.418a2.091 2.091 0 0 0 0 2.967a2.11 2.11 0 0 0 2.976 0l7.407 -7.385", "M18.121 15.293l2.586 -2.586a1 1 0 0 0 0 -1.414l-7.586 -7.586a1 1 0 0 0 -1.414 0l-2.586 2.586a1 1 0 0 0 0 1.414l7.586 7.586a1 1 0 0 0 1.414 0"]
		},
		"hand-finger": {
			"filled": false,
			"paths": [
				"M8 13v-8.5a1.5 1.5 0 0 1 3 0v7.5",
				"M11 11.5v-2a1.5 1.5 0 1 1 3 0v2.5",
				"M14 10.5a1.5 1.5 0 0 1 3 0v1.5",
				"M17 11.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47"
			]
		},
		"hand-stop": {
			"filled": false,
			"paths": [
				"M8 13v-7.5a1.5 1.5 0 0 1 3 0v6.5",
				"M11 5.5v-2a1.5 1.5 0 1 1 3 0v8.5",
				"M14 5.5a1.5 1.5 0 0 1 3 0v6.5",
				"M17 7.5a1.5 1.5 0 0 1 3 0v8.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47"
			]
		},
		"hanger-off": {
			"filled": false,
			"paths": ["M14 6a2 2 0 1 0 -4 0m6.506 6.506l3.461 1.922a2 2 0 0 1 1.029 1.749v.823m-2 2h-14a2 2 0 0 1 -2 -2v-.823a2 2 0 0 1 1.029 -1.749l6.673 -3.707", "M3 3l18 18"]
		},
		"hanger": {
			"filled": false,
			"paths": ["M14 6a2 2 0 1 0 -4 0c0 1.667 .67 3 2 4h-.008l7.971 4.428a2 2 0 0 1 1.029 1.749v.823a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-.823a2 2 0 0 1 1.029 -1.749l7.971 -4.428"]
		},
		"heart": {
			"filled": true,
			"paths": ["M6.979 3.074a6 6 0 0 1 4.988 1.425l.037 .033l.034 -.03a6 6 0 0 1 4.733 -1.44l.246 .036a6 6 0 0 1 3.364 10.008l-.18 .185l-.048 .041l-7.45 7.379a1 1 0 0 1 -1.313 .082l-.094 -.082l-7.493 -7.422a6 6 0 0 1 3.176 -10.215z"]
		},
		"help-circle": {
			"filled": true,
			"paths": ["M12 2c5.523 0 10 4.477 10 10a10 10 0 0 1 -19.995 .324l-.005 -.324l.004 -.28c.148 -5.393 4.566 -9.72 9.996 -9.72zm0 13a1 1 0 0 0 -.993 .883l-.007 .117l.007 .127a1 1 0 0 0 1.986 0l.007 -.117l-.007 -.127a1 1 0 0 0 -.993 -.883zm1.368 -6.673a2.98 2.98 0 0 0 -3.631 .728a1 1 0 0 0 1.44 1.383l.171 -.18a.98 .98 0 0 1 1.11 -.15a1 1 0 0 1 -.34 1.886l-.232 .012a1 1 0 0 0 .111 1.994a3 3 0 0 0 1.371 -5.673z"]
		},
		"home-heart": {
			"filled": false,
			"paths": [
				"M21 12l-9 -9l-9 9h2v7a2 2 0 0 0 2 2h6",
				"M9 21v-6a2 2 0 0 1 2 -2h2c.39 0 .754 .112 1.061 .304",
				"M19 21.5l2.518 -2.58a1.74 1.74 0 0 0 0 -2.413a1.627 1.627 0 0 0 -2.346 0l-.168 .172l-.168 -.172a1.627 1.627 0 0 0 -2.346 0a1.74 1.74 0 0 0 0 2.412l2.51 2.59l0 -.009"
			]
		},
		"horse": {
			"filled": false,
			"paths": ["M7 10l-.85 8.507a1.357 1.357 0 0 0 1.35 1.493h.146a2 2 0 0 0 1.857 -1.257l.994 -2.486a2 2 0 0 1 1.857 -1.257h1.292a2 2 0 0 1 1.857 1.257l.994 2.486a2 2 0 0 0 1.857 1.257h.146a1.37 1.37 0 0 0 1.364 -1.494l-.864 -9.506h-8c0 -3 -3 -5 -6 -5l-3 6l2 2l3 -2", "M22 14v-2a3 3 0 0 0 -3 -3"]
		},
		"hourglass": {
			"filled": true,
			"paths": ["M17 2a2 2 0 0 1 1.995 1.85l.005 .15v2a6.996 6.996 0 0 1 -3.393 6a6.994 6.994 0 0 1 3.388 5.728l.005 .272v2a2 2 0 0 1 -1.85 1.995l-.15 .005h-10a2 2 0 0 1 -1.995 -1.85l-.005 -.15v-2a6.996 6.996 0 0 1 3.393 -6a6.994 6.994 0 0 1 -3.388 -5.728l-.005 -.272v-2a2 2 0 0 1 1.85 -1.995l.15 -.005h10z"]
		},
		"id-badge-2": {
			"filled": false,
			"paths": [
				"M7 12h3v4h-3l0 -4",
				"M10 6h-6a1 1 0 0 0 -1 1v12a1 1 0 0 0 1 1h16a1 1 0 0 0 1 -1v-12a1 1 0 0 0 -1 -1h-6",
				"M10 4a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v3a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -3",
				"M14 16h2",
				"M14 12h4"
			]
		},
		"info-circle": {
			"filled": true,
			"paths": ["M12 2c5.523 0 10 4.477 10 10a10 10 0 0 1 -19.995 .324l-.005 -.324l.004 -.28c.148 -5.393 4.566 -9.72 9.996 -9.72zm0 9h-1l-.117 .007a1 1 0 0 0 0 1.986l.117 .007v3l.007 .117a1 1 0 0 0 .876 .876l.117 .007h1l.117 -.007a1 1 0 0 0 .876 -.876l.007 -.117l-.007 -.117a1 1 0 0 0 -.764 -.857l-.112 -.02l-.117 -.006v-3l-.007 -.117a1 1 0 0 0 -.876 -.876l-.117 -.007zm.01 -3l-.127 .007a1 1 0 0 0 0 1.986l.117 .007l.127 -.007a1 1 0 0 0 0 -1.986l-.117 -.007z"]
		},
		"keyboard": {
			"filled": true,
			"paths": ["M20 5a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-16a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3zm-14 8a1 1 0 0 0 -1 1v.01a1 1 0 0 0 2 0v-.01a1 1 0 0 0 -1 -1m12 0a1 1 0 0 0 -1 1v.01a1 1 0 0 0 2 0v-.01a1 1 0 0 0 -1 -1m-7.998 0a1 1 0 0 0 -.004 2l4 .01a1 1 0 0 0 .005 -2zm-4.002 -4a1 1 0 0 0 -1 1v.01a1 1 0 0 0 2 0v-.01a1 1 0 0 0 -1 -1m4 0a1 1 0 0 0 -1 1v.01a1 1 0 0 0 2 0v-.01a1 1 0 0 0 -1 -1m4 0a1 1 0 0 0 -1 1v.01a1 1 0 0 0 2 0v-.01a1 1 0 0 0 -1 -1m4 0a1 1 0 0 0 -1 1v.01a1 1 0 0 0 2 0v-.01a1 1 0 0 0 -1 -1"]
		},
		"layers-intersect": {
			"filled": false,
			"paths": ["M8 6a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -8", "M4 10a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -8"]
		},
		"link": {
			"filled": true,
			"paths": [
				"M15.707 8.293a1 1 0 0 1 0 1.414l-6 6a1 1 0 1 1 -1.414 -1.414l6 -6a1 1 0 0 1 1.414 0",
				"M19.242 4.757c2.343 2.344 2.342 6.143 -.052 8.534l-.534 .464a1 1 0 1 1 -1.312 -1.51l.483 -.416a4 4 0 0 0 0 -5.657c-1.562 -1.563 -4.095 -1.563 -5.607 -.054l-.463 .536a1 1 0 1 1 -1.514 -1.308l.513 -.59a6 6 0 0 1 8.486 .001",
				"M6.75 10.338a1 1 0 0 1 -.088 1.411l-.483 .425a3.97 3.97 0 0 0 0 5.649a4.064 4.064 0 0 0 5.678 .038l.34 -.458a1 1 0 1 1 1.606 1.194l-.397 .534l-.1 .114a6.07 6.07 0 0 1 -8.533 0a5.97 5.97 0 0 1 -1.773 -4.247c0 -1.595 .638 -3.124 1.814 -4.284l.524 -.463a1 1 0 0 1 1.411 .087"
			]
		},
		"lock-off": {
			"filled": false,
			"paths": [
				"M15 11h2a2 2 0 0 1 2 2v2m0 4a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2h4",
				"M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0",
				"M8 11v-3m.719 -3.289a4 4 0 0 1 7.281 2.289v4",
				"M3 3l18 18"
			]
		},
		"lock-open": {
			"filled": false,
			"paths": [
				"M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2l0 -6",
				"M11 16a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
				"M8 11v-5a4 4 0 0 1 8 0"
			]
		},
		"lock-question": {
			"filled": false,
			"paths": [
				"M15 21h-8a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2h10c.265 0 .518 .052 .75 .145",
				"M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0",
				"M8 11v-4a4 4 0 1 1 8 0v4",
				"M19 22v.01",
				"M19 19a2.003 2.003 0 0 0 .914 -3.782a1.98 1.98 0 0 0 -2.414 .483"
			]
		},
		"lock-search": {
			"filled": false,
			"paths": [
				"M11.5 21h-4.5a2 2 0 0 1 -2 -2v-6a2 2 0 0 1 2 -2h10",
				"M8 11v-4a4 4 0 1 1 8 0v4",
				"M15 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
				"M20.2 20.2l1.8 1.8"
			]
		},
		"lock": {
			"filled": true,
			"paths": ["M12 2a5 5 0 0 1 5 5v3a3 3 0 0 1 3 3v6a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-6a3 3 0 0 1 3 -3v-3a5 5 0 0 1 5 -5m0 12a2 2 0 0 0 -1.995 1.85l-.005 .15a2 2 0 1 0 2 -2m0 -10a3 3 0 0 0 -3 3v3h6v-3a3 3 0 0 0 -3 -3"]
		},
		"map-2": {
			"filled": false,
			"paths": [
				"M12 18.5l-3 -1.5l-6 3v-13l6 -3l6 3l6 -3v7.5",
				"M9 4v13",
				"M15 7v5.5",
				"M21.121 20.121a3 3 0 1 0 -4.242 0c.418 .419 1.125 1.045 2.121 1.879c1.051 -.89 1.759 -1.516 2.121 -1.879",
				"M19 18v.01"
			]
		},
		"map-pin": {
			"filled": true,
			"paths": ["M18.364 4.636a9 9 0 0 1 .203 12.519l-.203 .21l-4.243 4.242a3 3 0 0 1 -4.097 .135l-.144 -.135l-4.244 -4.243a9 9 0 0 1 12.728 -12.728zm-6.364 3.364a3 3 0 1 0 0 6a3 3 0 0 0 0 -6"]
		},
		"masks-theater": {
			"filled": false,
			"paths": [
				"M13.192 9h6.616a2 2 0 0 1 1.992 2.183l-.567 6.182a4 4 0 0 1 -3.983 3.635h-1.5a4 4 0 0 1 -3.983 -3.635l-.567 -6.182a2 2 0 0 1 1.992 -2.183",
				"M15 13h.01",
				"M18 13h.01",
				"M15 16.5c1 .667 2 .667 3 0",
				"M8.632 15.982a4.037 4.037 0 0 1 -.382 .018h-1.5a4 4 0 0 1 -3.983 -3.635l-.567 -6.182a2 2 0 0 1 1.992 -2.183h6.616a2 2 0 0 1 2 2",
				"M6 8h.01",
				"M9 8h.01",
				"M6 12c.764 -.51 1.528 -.63 2.291 -.36"
			]
		},
		"maximize": {
			"filled": false,
			"paths": [
				"M4 8v-2a2 2 0 0 1 2 -2h2",
				"M4 16v2a2 2 0 0 0 2 2h2",
				"M16 4h2a2 2 0 0 1 2 2v2",
				"M16 20h2a2 2 0 0 0 2 -2v-2"
			]
		},
		"message-dots": {
			"filled": false,
			"paths": [
				"M12 11v.01",
				"M8 11v.01",
				"M16 11v.01",
				"M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3l12 0"
			]
		},
		"minimize": {
			"filled": false,
			"paths": [
				"M15 19v-2a2 2 0 0 1 2 -2h2",
				"M15 5v2a2 2 0 0 0 2 2h2",
				"M5 15h2a2 2 0 0 1 2 2v2",
				"M5 9h2a2 2 0 0 0 2 -2v-2"
			]
		},
		"minus": {
			"filled": false,
			"paths": ["M5 12l14 0"]
		},
		"mood-cry": {
			"filled": false,
			"paths": [
				"M9 10l.01 0",
				"M15 10l.01 0",
				"M9.5 15.25a3.5 3.5 0 0 1 5 0",
				"M17.566 17.606a2 2 0 1 0 2.897 .03l-1.463 -1.636l-1.434 1.606",
				"M20.865 13.517a8.937 8.937 0 0 0 .135 -1.517a9 9 0 1 0 -9 9c.69 0 1.36 -.076 2 -.222"
			]
		},
		"movie": {
			"filled": false,
			"paths": [
				"M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12",
				"M8 4l0 16",
				"M16 4l0 16",
				"M4 8l4 0",
				"M4 16l4 0",
				"M4 12l16 0",
				"M16 8l4 0",
				"M16 16l4 0"
			]
		},
		"news": {
			"filled": false,
			"paths": [
				"M16 6h3a1 1 0 0 1 1 1v11a2 2 0 0 1 -4 0v-13a1 1 0 0 0 -1 -1h-10a1 1 0 0 0 -1 1v12a3 3 0 0 0 3 3h11",
				"M8 8l4 0",
				"M8 12l4 0",
				"M8 16l4 0"
			]
		},
		"palette": {
			"filled": true,
			"paths": ["M12 2c5.498 0 10 4.002 10 9c0 1.351 -.6 2.64 -1.654 3.576c-1.03 .914 -2.412 1.424 -3.846 1.424h-2.516a1 1 0 0 0 -.5 1.875a1 1 0 0 1 .194 .14a2.3 2.3 0 0 1 -1.597 3.99l-.156 -.009l.068 .004l-.273 -.004c-5.3 -.146 -9.57 -4.416 -9.716 -9.716l-.004 -.28c0 -5.523 4.477 -10 10 -10m-3.5 6.5a2 2 0 0 0 -1.995 1.85l-.005 .15a2 2 0 1 0 2 -2m8 0a2 2 0 0 0 -1.995 1.85l-.005 .15a2 2 0 1 0 2 -2m-4 -3a2 2 0 0 0 -1.995 1.85l-.005 .15a2 2 0 1 0 2 -2"]
		},
		"pencil": {
			"filled": true,
			"paths": ["M12.085 6.5l5.415 5.415l-8.793 8.792a1 1 0 0 1 -.707 .293h-4a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 .293 -.707zm5.406 -2.698a3.828 3.828 0 0 1 1.716 6.405l-.292 .293l-5.415 -5.415l.293 -.292a3.83 3.83 0 0 1 3.698 -.991"]
		},
		"photo": {
			"filled": true,
			"paths": ["M8.813 11.612c.457 -.38 .918 -.38 1.386 .011l.108 .098l4.986 4.986l.094 .083a1 1 0 0 0 1.403 -1.403l-.083 -.094l-1.292 -1.293l.292 -.293l.106 -.095c.457 -.38 .918 -.38 1.386 .011l.108 .098l4.674 4.675a4 4 0 0 1 -3.775 3.599l-.206 .005h-12a4 4 0 0 1 -3.98 -3.603l6.687 -6.69l.106 -.095zm9.187 -9.612a4 4 0 0 1 3.995 3.8l.005 .2v9.585l-3.293 -3.292l-.15 -.137c-1.256 -1.095 -2.85 -1.097 -4.096 -.017l-.154 .14l-.307 .306l-2.293 -2.292l-.15 -.137c-1.256 -1.095 -2.85 -1.097 -4.096 -.017l-.154 .14l-5.307 5.306v-9.585a4 4 0 0 1 3.8 -3.995l.2 -.005h12zm-2.99 5l-.127 .007a1 1 0 0 0 0 1.986l.117 .007l.127 -.007a1 1 0 0 0 0 -1.986l-.117 -.007z"]
		},
		"player-pause": {
			"filled": true,
			"paths": ["M9 4h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h2a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2z", "M17 4h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h2a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2z"]
		},
		"player-play": {
			"filled": true,
			"paths": ["M6 4v16a1 1 0 0 0 1.524 .852l13 -8a1 1 0 0 0 0 -1.704l-13 -8a1 1 0 0 0 -1.524 .852z"]
		},
		"plus": {
			"filled": false,
			"paths": ["M12 5l0 14", "M5 12l14 0"]
		},
		"pray": {
			"filled": false,
			"paths": ["M11 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0", "M7 20h8l-4 -4v-7l4 3l2 -2"]
		},
		"prison": {
			"filled": false,
			"paths": [
				"M18 4v16",
				"M14 4v16",
				"M6 4v5",
				"M6 15v5",
				"M10 4v5",
				"M11 9h-6v6h6l0 -6",
				"M10 15v5",
				"M8 12h-.01"
			]
		},
		"puzzle": {
			"filled": true,
			"paths": ["M10 2a3 3 0 0 1 2.995 2.824l.005 .176v1h3a2 2 0 0 1 1.995 1.85l.005 .15v3h1a3 3 0 0 1 .176 5.995l-.176 .005h-1v3a2 2 0 0 1 -1.85 1.995l-.15 .005h-3a2 2 0 0 1 -1.995 -1.85l-.005 -.15v-1a1 1 0 0 0 -1.993 -.117l-.007 .117v1a2 2 0 0 1 -1.85 1.995l-.15 .005h-3a2 2 0 0 1 -1.995 -1.85l-.005 -.15v-3a2 2 0 0 1 1.85 -1.995l.15 -.005h1a1 1 0 0 0 .117 -1.993l-.117 -.007h-1a2 2 0 0 1 -1.995 -1.85l-.005 -.15v-3a2 2 0 0 1 1.85 -1.995l.15 -.005h3v-1a3 3 0 0 1 3 -3z"]
		},
		"refresh": {
			"filled": false,
			"paths": ["M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4", "M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"]
		},
		"run": {
			"filled": false,
			"paths": [
				"M11.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
				"M4 17l5 1l.75 -1.5",
				"M15 21v-4l-4 -3l1 -6",
				"M7 12v-3l5 -1l3 3l3 1"
			]
		},
		"school": {
			"filled": true,
			"paths": ["M19 13.431v2.569c0 2.398 -3.205 4 -7 4s-7 -1.602 -7 -4v-2.569l5.886 2.354a3 3 0 0 0 2.011 .078l.217 -.078zm2 -2.955l-8.629 3.452a1 1 0 0 1 -.742 0l-10 -4c-.839 -.335 -.839 -1.521 0 -1.856l10 -4a1 1 0 0 1 .245 -.064l.126 -.008l.126 .008a1 1 0 0 1 .245 .064l10.032 4.013l.108 .055l.099 .068l.088 .076l.075 .082l.035 .044l.073 .115l.052 .115l.034 .102l.025 .135l.006 .058l.002 6.065a1 1 0 0 1 -2 0z"]
		},
		"scissors": {
			"filled": false,
			"paths": [
				"M3 7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
				"M3 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
				"M8.6 8.6l10.4 10.4",
				"M8.6 15.4l10.4 -10.4"
			]
		},
		"scuba-mask": {
			"filled": false,
			"paths": ["M4 7h12a1 1 0 0 1 1 1v4.5a2.5 2.5 0 0 1 -2.5 2.5h-.5a2 2 0 0 1 -2 -2a2 2 0 1 0 -4 0a2 2 0 0 1 -2 2h-.5a2.5 2.5 0 0 1 -2.5 -2.5v-4.5a1 1 0 0 1 1 -1", "M10 17a2 2 0 0 0 2 2h3.5a5.5 5.5 0 0 0 5.5 -5.5v-9.5"]
		},
		"search": {
			"filled": true,
			"paths": ["M14 3.072a8 8 0 0 1 2.32 11.834l5.387 5.387a1 1 0 0 1 -1.414 1.414l-5.388 -5.387a8 8 0 1 1 -.905 -13.249"]
		},
		"send": {
			"filled": true,
			"paths": ["M21.864 3.549l-6.454 17.868a1.55 1.55 0 0 1 -1.41 .903a1.54 1.54 0 0 1 -1.394 -.874l-2.88 -5.759zm-1.414 -1.414l-12.139 12.138l-5.728 -2.864a1.55 1.55 0 0 1 -.903 -1.409c0 -.606 .353 -1.157 .981 -1.44z"]
		},
		"settings": {
			"filled": true,
			"paths": ["M14.647 4.081a.724 .724 0 0 0 1.08 .448c2.439 -1.485 5.23 1.305 3.745 3.744a.724 .724 0 0 0 .447 1.08c2.775 .673 2.775 4.62 0 5.294a.724 .724 0 0 0 -.448 1.08c1.485 2.439 -1.305 5.23 -3.744 3.745a.724 .724 0 0 0 -1.08 .447c-.673 2.775 -4.62 2.775 -5.294 0a.724 .724 0 0 0 -1.08 -.448c-2.439 1.485 -5.23 -1.305 -3.745 -3.744a.724 .724 0 0 0 -.447 -1.08c-2.775 -.673 -2.775 -4.62 0 -5.294a.724 .724 0 0 0 .448 -1.08c-1.485 -2.439 1.305 -5.23 3.744 -3.745a.722 .722 0 0 0 1.08 -.447c.673 -2.775 4.62 -2.775 5.294 0zm-2.647 4.919a3 3 0 1 0 0 6a3 3 0 0 0 0 -6"]
		},
		"shield": {
			"filled": true,
			"paths": ["M11.884 2.007l.114 -.007l.118 .007l.059 .008l.061 .013l.111 .034a.993 .993 0 0 1 .217 .112l.104 .082l.255 .218a11 11 0 0 0 7.189 2.537l.342 -.01a1 1 0 0 1 1.005 .717a13 13 0 0 1 -9.208 16.25a1 1 0 0 1 -.502 0a13 13 0 0 1 -9.209 -16.25a1 1 0 0 1 1.005 -.717a11 11 0 0 0 7.531 -2.527l.263 -.225l.096 -.075a.993 .993 0 0 1 .217 -.112l.112 -.034a.97 .97 0 0 1 .119 -.021z"]
		},
		"shirt-off": {
			"filled": false,
			"paths": ["M8.243 4.252l.757 -.252c0 .43 .09 .837 .252 1.206m1.395 1.472a3 3 0 0 0 4.353 -2.678l6 2v5h-3v3m0 4v1a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-8h-3v-5l2.26 -.753", "M3 3l18 18"]
		},
		"shirt": {
			"filled": true,
			"paths": ["M14.883 3.007l.095 -.007l.112 .004l.113 .017l.113 .03l6 2a1 1 0 0 1 .677 .833l.007 .116v5a1 1 0 0 1 -.883 .993l-.117 .007h-2v7a2 2 0 0 1 -1.85 1.995l-.15 .005h-10a2 2 0 0 1 -1.995 -1.85l-.005 -.15v-7h-2a1 1 0 0 1 -.993 -.883l-.007 -.117v-5a1 1 0 0 1 .576 -.906l.108 -.043l6 -2a1 1 0 0 1 1.316 .949a2 2 0 0 0 3.995 .15l.009 -.24l.017 -.113l.037 -.134l.044 -.103l.05 -.092l.068 -.093l.069 -.08c.056 -.054 .113 -.1 .175 -.14l.096 -.053l.103 -.044l.108 -.032l.112 -.02z"]
		},
		"shopping-bag-minus": {
			"filled": false,
			"paths": [
				"M12.5 21h-3.926a3 3 0 0 1 -2.965 -2.544l-1.255 -8.152a2 2 0 0 1 1.977 -2.304h11.339a2 2 0 0 1 1.977 2.304l-.73 4.744",
				"M9 11v-5a3 3 0 0 1 6 0v5",
				"M16 19h6"
			]
		},
		"shopping-bag-plus": {
			"filled": false,
			"paths": [
				"M12.5 21h-3.926a3 3 0 0 1 -2.965 -2.544l-1.255 -8.152a2 2 0 0 1 1.977 -2.304h11.339a2 2 0 0 1 1.977 2.304l-.263 1.708",
				"M16 19h6",
				"M19 16v6",
				"M9 11v-5a3 3 0 0 1 6 0v5"
			]
		},
		"shopping-bag-search": {
			"filled": false,
			"paths": [
				"M11.5 21h-2.926a3 3 0 0 1 -2.965 -2.544l-1.255 -8.152a2 2 0 0 1 1.977 -2.304h11.339a2 2 0 0 1 1.977 2.304l-.117 .761",
				"M9 11v-5a3 3 0 0 1 6 0v5",
				"M15 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
				"M20.2 20.2l1.8 1.8"
			]
		},
		"shopping-bag": {
			"filled": false,
			"paths": ["M6.331 8h11.339a2 2 0 0 1 1.977 2.304l-1.255 8.152a3 3 0 0 1 -2.966 2.544h-6.852a3 3 0 0 1 -2.965 -2.544l-1.255 -8.152a2 2 0 0 1 1.977 -2.304", "M9 11v-5a3 3 0 0 1 6 0v5"]
		},
		"sofa": {
			"filled": false,
			"paths": [
				"M4 11a2 2 0 0 1 2 2v1h12v-1a2 2 0 1 1 4 0v5a1 1 0 0 1 -1 1h-18a1 1 0 0 1 -1 -1v-5a2 2 0 0 1 2 -2",
				"M4 11v-3a3 3 0 0 1 3 -3h10a3 3 0 0 1 3 3v3",
				"M12 5v9"
			]
		},
		"spy": {
			"filled": false,
			"paths": [
				"M3 11h18",
				"M5 11v-4a3 3 0 0 1 3 -3h8a3 3 0 0 1 3 3v4",
				"M4 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
				"M14 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
				"M10 17h4"
			]
		},
		"square": {
			"filled": false,
			"paths": ["M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14"]
		},
		"stairs-down": {
			"filled": false,
			"paths": [
				"M22 21h-5v-5h-5v-5h-5v-5h-5",
				"M18 3v7",
				"M15 7l3 3l3 -3"
			]
		},
		"stairs-up": {
			"filled": false,
			"paths": [
				"M22 6h-5v5h-5v5h-5v5h-5",
				"M6 10v-7",
				"M3 6l3 -3l3 3"
			]
		},
		"star": {
			"filled": false,
			"paths": ["M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873l-6.158 -3.245"]
		},
		"sun": {
			"filled": true,
			"paths": [
				"M12 19a1 1 0 0 1 .993 .883l.007 .117v1a1 1 0 0 1 -1.993 .117l-.007 -.117v-1a1 1 0 0 1 1 -1z",
				"M18.313 16.91l.094 .083l.7 .7a1 1 0 0 1 -1.32 1.497l-.094 -.083l-.7 -.7a1 1 0 0 1 1.218 -1.567l.102 .07z",
				"M7.007 16.993a1 1 0 0 1 .083 1.32l-.083 .094l-.7 .7a1 1 0 0 1 -1.497 -1.32l.083 -.094l.7 -.7a1 1 0 0 1 1.414 0z",
				"M4 11a1 1 0 0 1 .117 1.993l-.117 .007h-1a1 1 0 0 1 -.117 -1.993l.117 -.007h1z",
				"M21 11a1 1 0 0 1 .117 1.993l-.117 .007h-1a1 1 0 0 1 -.117 -1.993l.117 -.007h1z",
				"M6.213 4.81l.094 .083l.7 .7a1 1 0 0 1 -1.32 1.497l-.094 -.083l-.7 -.7a1 1 0 0 1 1.217 -1.567l.102 .07z",
				"M19.107 4.893a1 1 0 0 1 .083 1.32l-.083 .094l-.7 .7a1 1 0 0 1 -1.497 -1.32l.083 -.094l.7 -.7a1 1 0 0 1 1.414 0z",
				"M12 2a1 1 0 0 1 .993 .883l.007 .117v1a1 1 0 0 1 -1.993 .117l-.007 -.117v-1a1 1 0 0 1 1 -1z",
				"M12 7a5 5 0 1 1 -4.995 5.217l-.005 -.217l.005 -.217a5 5 0 0 1 4.995 -4.783z"
			]
		},
		"switch-horizontal": {
			"filled": false,
			"paths": [
				"M16 3l4 4l-4 4",
				"M10 7l10 0",
				"M8 13l-4 4l4 4",
				"M4 17l9 0"
			]
		},
		"sword": {
			"filled": false,
			"paths": ["M20 4v5l-9 7l-4 4l-3 -3l4 -4l7 -9l5 0", "M6.5 11.5l6 6"]
		},
		"swords": {
			"filled": false,
			"paths": [
				"M21 3v5l-11 9l-4 4l-3 -3l4 -4l9 -11l5 0",
				"M5 13l6 6",
				"M14.32 17.32l3.68 3.68l3 -3l-3.365 -3.365",
				"M10 5.5l-2 -2.5h-5v5l3 2.5"
			]
		},
		"topology-star-3": {
			"filled": false,
			"paths": [
				"M10 19a2 2 0 1 0 -4 0a2 2 0 0 0 4 0",
				"M18 5a2 2 0 1 0 -4 0a2 2 0 0 0 4 0",
				"M10 5a2 2 0 1 0 -4 0a2 2 0 0 0 4 0",
				"M6 12a2 2 0 1 0 -4 0a2 2 0 0 0 4 0",
				"M18 19a2 2 0 1 0 -4 0a2 2 0 0 0 4 0",
				"M14 12a2 2 0 1 0 -4 0a2 2 0 0 0 4 0",
				"M22 12a2 2 0 1 0 -4 0a2 2 0 0 0 4 0",
				"M6 12h4",
				"M14 12h4",
				"M15 7l-2 3",
				"M9 7l2 3",
				"M11 14l-2 3",
				"M13 14l2 3"
			]
		},
		"torii": {
			"filled": false,
			"paths": [
				"M4 4c5.333 1.333 10.667 1.333 16 0",
				"M4 8h16",
				"M12 5v3",
				"M18 4.5v15.5",
				"M6 4.5v15.5"
			]
		},
		"trash": {
			"filled": true,
			"paths": ["M20 6a1 1 0 0 1 .117 1.993l-.117 .007h-.081l-.919 11a3 3 0 0 1 -2.824 2.995l-.176 .005h-8c-1.598 0 -2.904 -1.249 -2.992 -2.75l-.005 -.167l-.923 -11.083h-.08a1 1 0 0 1 -.117 -1.993l.117 -.007zm-10 4a1 1 0 0 0 -1 1v6a1 1 0 0 0 2 0v-6a1 1 0 0 0 -1 -1m4 0a1 1 0 0 0 -1 1v6a1 1 0 0 0 2 0v-6a1 1 0 0 0 -1 -1", "M14 2a2 2 0 0 1 2 2a1 1 0 0 1 -1.993 .117l-.007 -.117h-4l-.007 .117a1 1 0 0 1 -1.993 -.117a2 2 0 0 1 1.85 -1.995l.15 -.005z"]
		},
		"treasure-chest": {
			"filled": false,
			"paths": [
				"M4 19h16a1 1 0 0 0 1 -1v-9a4 4 0 0 0 -4 -4h-10a4 4 0 0 0 -4 4v9a1 1 0 0 0 1 1",
				"M3 11h18",
				"M16 5v14",
				"M8 5v14",
				"M12 11v2"
			]
		},
		"tree": {
			"filled": false,
			"paths": [
				"M12 13l-2 -2",
				"M12 12l2 -2",
				"M12 21v-13",
				"M9.824 16a3 3 0 0 1 -2.743 -3.69a3 3 0 0 1 .304 -4.833a3 3 0 0 1 4.615 -3.707a3 3 0 0 1 4.614 3.707a3 3 0 0 1 .305 4.833a3 3 0 0 1 -2.919 3.695h-4l-.176 -.005"
			]
		},
		"upload": {
			"filled": false,
			"paths": [
				"M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2",
				"M7 9l5 -5l5 5",
				"M12 4l0 12"
			]
		},
		"user-check": {
			"filled": false,
			"paths": [
				"M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0",
				"M6 21v-2a4 4 0 0 1 4 -4h4",
				"M15 19l2 2l4 -4"
			]
		},
		"user-off": {
			"filled": false,
			"paths": [
				"M8.18 8.189a4.01 4.01 0 0 0 2.616 2.627m3.507 -.545a4 4 0 1 0 -5.59 -5.552",
				"M6 21v-2a4 4 0 0 1 4 -4h4c.412 0 .81 .062 1.183 .178m2.633 2.618c.12 .38 .184 .785 .184 1.204v2",
				"M3 3l18 18"
			]
		},
		"user-x": {
			"filled": false,
			"paths": [
				"M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0",
				"M6 21v-2a4 4 0 0 1 4 -4h3.5",
				"M22 22l-5 -5",
				"M17 22l5 -5"
			]
		},
		"user": {
			"filled": true,
			"paths": ["M12 2a5 5 0 1 1 -5 5l.005 -.217a5 5 0 0 1 4.995 -4.783z", "M14 14a5 5 0 0 1 5 5v1a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-1a5 5 0 0 1 5 -5h4z"]
		},
		"users": {
			"filled": false,
			"paths": [
				"M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0",
				"M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2",
				"M16 3.13a4 4 0 0 1 0 7.75",
				"M21 21v-2a4 4 0 0 0 -3 -3.85"
			]
		},
		"vaccine": {
			"filled": false,
			"paths": [
				"M17 3l4 4",
				"M19 5l-4.5 4.5",
				"M11.5 6.5l6 6",
				"M16.5 11.5l-6.5 6.5h-4v-4l6.5 -6.5",
				"M7.5 12.5l1.5 1.5",
				"M10.5 9.5l1.5 1.5",
				"M3 21l3 -3"
			]
		},
		"volume-off": {
			"filled": false,
			"paths": [
				"M15 8a5 5 0 0 1 1.912 4.934m-1.377 2.602a5 5 0 0 1 -.535 .464",
				"M17.7 5a9 9 0 0 1 2.362 11.086m-1.676 2.299a9 9 0 0 1 -.686 .615",
				"M9.069 5.054l.431 -.554a.8 .8 0 0 1 1.5 .5v2m0 4v8a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l1.294 -1.664",
				"M3 3l18 18"
			]
		},
		"volume": {
			"filled": false,
			"paths": [
				"M15 8a5 5 0 0 1 0 8",
				"M17.7 5a9 9 0 0 1 0 14",
				"M6 15h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l3.5 -4.5a.8 .8 0 0 1 1.5 .5v14a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5"
			]
		},
		"wand": {
			"filled": false,
			"paths": [
				"M6 21l15 -15l-3 -3l-15 15l3 3",
				"M15 6l3 3",
				"M9 3a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2",
				"M19 13a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2"
			]
		},
		"world": {
			"filled": true,
			"paths": [
				"M21.165 16a10 10 0 0 1 -8.434 5.973a1 1 0 0 0 .617 -.444a18 18 0 0 0 2.28 -5.528z",
				"M8.372 16a18 18 0 0 0 2.28 5.53a1 1 0 0 0 .616 .443a10 10 0 0 1 -8.433 -5.973z",
				"M13.57 16a16 16 0 0 1 -1.57 3.884a16 16 0 0 1 -1.57 -3.884",
				"M8.034 10a18 18 0 0 0 0 4h-5.832a10 10 0 0 1 -.002 -4z",
				"M13.952 10a16 16 0 0 1 0 4h-3.904a16 16 0 0 1 0 -4z",
				"M21.8 10a10.05 10.05 0 0 1 -.002 4h-5.832c.149 -1.329 .149 -2.67 0 -4z",
				"M11.267 2.027a1 1 0 0 0 -.615 .444a18 18 0 0 0 -2.28 5.529h-5.54a10.01 10.01 0 0 1 8.334 -5.967z",
				"M12 4.116a16 16 0 0 1 1.57 3.885h-3.14c.34 -1.317 .85 -2.6 1.53 -3.817z",
				"M12.733 2.026a10.01 10.01 0 0 1 8.435 5.974h-5.54a18 18 0 0 0 -2.28 -5.53a1 1 0 0 0 -.517 -.414z"
			]
		},
		"x": {
			"filled": false,
			"paths": ["M18 6l-12 12", "M6 6l12 12"]
		}
	};

// src/look/icon-names.js
/** Our icon, and the game's icons that it replaces: their file names in the folder Icons. */
	const NAMES = {
		adjustments: "DialogPermissionMode PermissionMode Preference Rectangle/Admin Rectangle/RoomAdmin",
		"alert-triangle": "Warning Warning.svg exclamation_triangle.svg",
		"arrow-back-up": "DialogNormalMode NormalMode Reply.svg Undo",
		"arrow-down": "South",
		"arrow-left": "West",
		"arrow-right": "East",
		"arrow-up": "North",
		asterisk: "CensoredWords",
		"ball-tennis": "Tennis",
		bed: "Bed Bedroom Room",
		bell: "Notifications",
		"bell-ringing": "ServiceBell",
		brush: "Paint Rectangle/CustomizationOn",
		"brush-off": "Rectangle/CustomizationOff",
		"building-castle": "Castle",
		"building-hospital": "Asylum",
		bulb: "Lightbulb",
		cake: "Birthday",
		camera: "Camera Foto Rectangle/Camera",
		cards: "ClubCard Poker",
		check: "Accept Checked ColorSelect",
		checkbox: "CheckAll",
		chess: "Chess",
		"chevron-down": "CaretDown.svg Down Dropdown",
		"chevron-left": "Prev",
		"chevron-right": "Next",
		"chevron-up": "CaretUp.svg Up",
		"chevrons-left": "Rectangle/PreviousCharacters",
		"chevrons-right": "Rectangle/NextCharacters",
		"circle-check": "check_circle.svg",
		"circle-x": "Remove cross_circle.svg",
		clipboard: "Paste Paste.svg",
		code: "Scripts",
		coffee: "Coffee",
		coin: "Money",
		copy: "Copy Copy.svg",
		"device-floppy": "Save",
		"device-gamepad-2": "Arcade Rectangle/GameOption",
		"device-remote": "Remote",
		"dice-5": "Random WearRandom",
		"door-exit": "Escape Exit Rectangle/Exit",
		"door-enter": "ExitToRoom",
		download: "Download",
		ear: "Whisper",
		eraser: "Eraser.svg",
		eye: "Public Rectangle/Icons0 Rectangle/Icons1",
		"eye-closed": "Rectangle/Icons2 Rectangle/Icons3",
		"eye-off": "HiddenItem Private PrivateInvert Visibility",
		"file-export": "Export",
		"file-import": "Import",
		flower: "Flower",
		"focus-2": "FocusEnabledWarning Rectangle/ClearFocus",
		gauge: "Difficulty",
		gavel: "Gavel",
		"gender-bigender": "Gender Gender.svg GenderInvert",
		"gender-female": "Female.svg FemaleInvert",
		"gender-male": "Male.svg MaleInvert",
		ghost: "GhostList",
		"grid-pattern": "EditTile",
		hammer: "Crafting",
		"hammer-off": "NoCraft",
		"hand-finger": "Use",
		"hand-stop": "Kidnap Restriction",
		hanger: "Wardrobe",
		"hanger-off": "NoWardrobe",
		heart: "Arousal Lover",
		"help-circle": "Question Question_Cyan Question_Yellow",
		"home-heart": "Family",
		horse: "Horse",
		hourglass: "Wait",
		"id-badge-2": "Title",
		"info-circle": "Information.svg Introduction info_circle.svg",
		keyboard: "Keyboard",
		"layers-intersect": "Layering",
		link: "Struggle TightenLoosen",
		lock: "CheckLocked Lock Locked Security",
		"lock-off": "NoLock",
		"lock-open": "CheckUnlocked Unlock Unlocked",
		"lock-question": "LockMenu",
		"lock-search": "InspectLock",
		"map-2": "MapTypeAlways MapTypeHybrid MapView Rectangle/MapView RoomTypeHybrid.svg RoomTypeMap.svg",
		"map-pin": "Here",
		"masks-theater": "Theater",
		maximize: "FullscreenEnter.svg",
		"message-dots": "Chat",
		minimize: "FullscreenExit.svg",
		minus: "Minus decrement.svg",
		"mood-cry": "Crying",
		movie: "MovieStudio",
		news: "Changelog",
		palette: "Color ColorBlocked ColorChange ColorChangeMulti ColorDefault",
		pencil: "Edit",
		photo: "Graphics",
		"player-pause": "Pause.svg",
		"player-play": "Play.svg Start",
		plus: "Plus increment.svg",
		pray: "Kneel Rectangle/Kneel",
		prison: "Cage Cell",
		puzzle: "Extensions",
		refresh: "DressReset Reset Reset.svg",
		run: "Platform",
		school: "College",
		scissors: "Rectangle/Cut",
		"scuba-mask": "Immersion",
		search: "Explore Search Search.svg",
		settings: "General SearchMenu",
		shield: "Admin",
		shirt: "Dress Rectangle/Dress",
		"shirt-off": "Naked",
		"shopping-bag": "Shop",
		"shopping-bag-minus": "ShopBuy",
		"shopping-bag-plus": "ShopSell",
		"shopping-bag-search": "ShopPreview",
		sofa: "Couch",
		spy: "Infiltration",
		square: "CheckNone",
		"stairs-down": "StairsDown",
		"stairs-up": "StairsUp",
		star: "SuperPowersActive SuperPowersInactive",
		sun: "Light",
		"switch-horizontal": "Swap",
		sword: "KinkyDungeon",
		swords: "Battle",
		"topology-star-3": "GGTS GGTS.svg GGTSControl",
		torii: "Dojo",
		trash: "Trash",
		"treasure-chest": "Chest",
		tree: "Tree",
		upload: "Upload",
		user: "Character Rectangle/Profile",
		"user-check": "RoomWhitelist WhiteList",
		"user-off": "CharacterOff",
		"user-x": "BlackList",
		users: "FriendList Rectangle/CharacterView RoomTypeNormal.svg",
		vaccine: "Therapy",
		volume: "Audio Audio1 Audio2 AudioOn",
		"volume-off": "Audio0 AudioOff",
		wand: "Magic MagicSchool",
		world: "Online",
		x: "Cancel ColorCancel CraftingCancel LockCancel Rectangle/Cancel cross.svg"
	};
	/** Icons whose colour says something. */
	const TINTS = {
		check: "success",
		"circle-check": "success",
		"alert-triangle": "amber",
		heart: "rose"
	};
	/** From the address of a picture of the game to the name of our icon. */
	const ICON_OF = new Map(Object.entries(NAMES).flatMap(([name, files]) => files.split(" ").map((file) => [`Icons/${file.includes(".") ? file : `${file}.png`}`, name])));
	const tintOf = (name) => TINTS[name];
	/** The game's drawings in black that have no icon of ours. Those in colour are not here. */
	const OWN_LINES = [
		"Activity",
		"BedroomBackground",
		"BlindToggle1",
		"BlindToggle2",
		"BlindToggle3",
		"CollegeBackground",
		"Diaper",
		"DiceHide",
		"DiceTheft",
		"Dismount",
		"EditObject",
		"FogActive",
		"FogInactive",
		"Maid",
		"Management",
		"Owner",
		"PickLock",
		"Refreshsments",
		"Rest",
		"SpitOutPacifier",
		"WinkBoth",
		"WinkLeft",
		"WinkNone",
		"WinkRight"
	];

// src/look/icons.js
	const drawings = /* @__PURE__ */ new Map();
	function drawingOf(name) {
		let drawing = drawings.get(name);
		if (!drawing) {
			const { filled, paths } = icons_default[name];
			drawings.set(name, drawing = {
				filled,
				paths: paths.map((d) => new Path2D(d))
			});
		}
		return drawing;
	}
	/** Draws one of our icons, `size` high and wide, around a point. */
	function drawIcon(ctx, name, x, y, size, color = INK) {
		const { filled, paths } = drawingOf(name);
		ctx.save();
		ctx.translate(x - size / 2, y - size / 2);
		ctx.scale(size / 24, size / 24);
		ctx.fillStyle = ctx.strokeStyle = color;
		ctx.lineWidth = 2;
		ctx.lineCap = ctx.lineJoin = "round";
		for (const path of paths) filled ? ctx.fill(path) : ctx.stroke(path);
		ctx.restore();
	}
	/** One of our icons as an address that a stylesheet can use, with some room around it. */
	function iconAddress(name, color = INK, room = 0) {
		const { filled, paths } = icons_default[name];
		const look = filled ? `fill="${color}"` : `fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
		const lines = paths.map((d) => `<path d="${d}"/>`).join("");
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[
			-room,
			-room,
			24 + 2 * room,
			24 + 2 * room
		].join(" ")}" ${look}>${lines}</svg>`;
		return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
	}
	const colorOf = (name) => SIGNALS[tintOf(name)] ?? "#EEF1FB";
	const iconFor = (url) => ICON_OF.get(url);
	const SIZE$1 = 180;
	const light = /* @__PURE__ */ new WeakMap();
	/**
	* The game's icons are black lines, made for white paper. Gives the same lines in light, or
	* the picture itself when it has colours of its own or is light already.
	* @param {HTMLImageElement | HTMLCanvasElement} picture
	*/
	function inLight(picture) {
		let result = light.get(picture);
		if (result) return result;
		result = picture;
		const scale = Math.min(1, SIZE$1 / Math.max(picture.width, picture.height));
		const canvas = document.createElement("canvas");
		canvas.width = Math.max(1, Math.round(picture.width * scale));
		canvas.height = Math.max(1, Math.round(picture.height * scale));
		const ctx = canvas.getContext("2d", { willReadFrequently: true });
		ctx.imageSmoothingQuality = "high";
		ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
		try {
			const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
			const { data } = image;
			let solid = 0;
			let colourful = 0;
			let dark = 0;
			for (let i = 0; i < data.length; i += 4) {
				if (data[i + 3] < 128) continue;
				const high = Math.max(data[i], data[i + 1], data[i + 2]);
				const low = Math.min(data[i], data[i + 1], data[i + 2]);
				solid++;
				if (high - low > 60) colourful++;
				if (high < 110) dark++;
			}
			if (colourful < solid * .08 && dark > solid * .05) {
				const [r, g, b] = [
					1,
					3,
					5
				].map((i) => parseInt(INK.slice(i, i + 2), 16));
				for (let i = 0; i < data.length; i += 4) {
					const paper = (data[i] + data[i + 1] + data[i + 2]) / 765;
					data[i + 3] *= 1 - paper;
					data[i] = r;
					data[i + 1] = g;
					data[i + 2] = b;
				}
				ctx.putImageData(image, 0, 0);
				result = canvas;
			}
		} catch {}
		light.set(picture, result);
		return result;
	}

// src/look/css/chat.css
	var chat_default = "/* The chat: plain words at the side of the room, where it gets dark. */\n\n#chat-room-div {\n  /* The game takes one gap for each part of the panel away from the height of the messages.\n     The space around the parts below adds up to just that. */\n  --gap-size: min(1dvh, 0.5dvw);\n  --button-size: min(6dvh, 3dvw);\n  --base-color: transparent;\n  background: none;\n  box-sizing: border-box;\n  color: var(--bcgo-ink);\n  font-size: 0.68em;\n  isolation: isolate;\n  margin: min(2dvh, 1dvw);\n  position: relative;\n}\n\n/* The room gets dark towards the side, without an edge. */\n#chat-room-div::before {\n  background: linear-gradient(\n    90deg,\n    transparent,\n    rgb(9 11 20 / 32%) 6%,\n    rgb(9 11 20 / 74%) 14%,\n    rgb(9 11 20 / 88%) 22%\n  );\n  content: '';\n  inset: max(-2dvh, -1dvw);\n  left: calc(-140 * var(--bcgo-u));\n  pointer-events: none;\n  position: absolute;\n  z-index: -1;\n}\n\n#chat-room-div > * {\n  margin-bottom: 0;\n}\n\n/* The row of icons above it. What one of them does is written under the row. */\n\n#chat-room-top-menu {\n  background: none;\n  box-sizing: border-box;\n  gap: 0;\n  height: min(9dvh, 4.5dvw);\n  justify-content: space-between;\n  padding: min(0.6dvh, 0.3dvw) min(1.2dvh, 0.6dvw) min(3dvh, 1.5dvw);\n  position: relative;\n}\n\n.chat-room-top-menu-btn {\n  --light-at-rest: 0;\n  --reach-x: 0.35em;\n  --reach-y: 0.35em;\n  position: static;\n\n  &::before {\n    inset: auto;\n    height: min(8dvh, 4dvw);\n    margin: max(-1.3dvh, -0.65dvw);\n    width: min(8dvh, 4dvw);\n  }\n}\n\n.chat-room-top-menu-btn .button-image {\n  height: 100%;\n  left: auto;\n  max-height: none;\n  position: static;\n  transform: none;\n  width: 100%;\n}\n\n.chat-room-top-menu-btn .button-tooltip.button-tooltip {\n  background: none;\n  box-shadow: none;\n  color: var(--bcgo-soft);\n  font-size: 0.72em;\n  inset: auto min(1.2dvh, 0.6dvw) 0 auto;\n  line-height: 1.3;\n  max-width: 100%;\n  overflow: hidden;\n  padding: 0;\n  text-overflow: ellipsis;\n  transform: none;\n}\n\n.chat-room-top-menu-btn[data-color='Limited'] {\n  --light-at-rest: 0.7;\n}\n\n.chat-room-top-menu-btn[data-color='Blocked'] {\n  --light: radial-gradient(closest-side, rgb(248 113 113 / 55%), transparent);\n  --light-at-rest: 1;\n}\n\n/* Getting free */\n\n#chat-room-struggle-bar {\n  background: none;\n  box-sizing: border-box;\n  height: min(6dvh, 3dvw);\n  margin-bottom: var(--gap-size);\n  padding-inline: min(1.4dvh, 0.7dvw);\n}\n\n.chat-room-struggle-label {\n  color: var(--bcgo-ink);\n}\n\n.chat-room-struggle-progress {\n  background: rgb(238 241 251 / 16%);\n  border: 0;\n  border-radius: 1em;\n  height: 0.28em;\n  overflow: hidden;\n}\n\n.chat-room-struggle-progress-fill {\n  background: linear-gradient(90deg, var(--bcgo-violet), var(--bcgo-teal));\n}\n\n.chat-room-struggle-btn {\n  height: 1.9em;\n}\n\n/* Messages */\n\n#TextAreaChatLog#TextAreaChatLog {\n  background: none;\n  border-radius: 0;\n  color: var(--bcgo-ink);\n  line-height: 1.38;\n  margin-bottom: calc(var(--gap-size) * 0.6);\n  scrollbar-color: rgb(167 139 250 / 40%) transparent;\n  scrollbar-width: thin;\n}\n\n#TextAreaChatLog .ChatMessage {\n  border-radius: 0;\n  margin-inline: min(1.2dvh, 0.6dvw);\n  min-height: 1.38em;\n  padding: 0.14em 0.4em;\n}\n\n#TextAreaChatLog .ChatMessageAction,\n#TextAreaChatLog .ChatMessageActivity,\n#TextAreaChatLog .ChatMessageEmote {\n  background: none;\n}\n\n#TextAreaChatLog .ChatMessageAction,\n#TextAreaChatLog .ChatMessageActivity,\n#TextAreaChatLog .ChatMessageNonDialogue,\n#TextAreaChatLog .ChatMessageEnterLeave {\n  color: var(--bcgo-muted);\n  font-size: 0.92em;\n}\n\n#TextAreaChatLog .ChatMessageEmote {\n  color: var(--bcgo-pale);\n}\n\n#TextAreaChatLog[data-colortheme$='2'] .ChatMessage:not(.chat-room-sep) {\n  background: linear-gradient(90deg, rgb(238 241 251 / 18%), transparent 80%) 0 100% / 100% 1px\n    no-repeat;\n}\n\n/* The game's own name colours, made light enough to be read. */\n#TextAreaChatLog#TextAreaChatLog .ChatMessageName {\n  color: var(--label-color, var(--bcgo-ink));\n  font-weight: 600;\n  text-shadow: none;\n\n  @supports (color: oklch(from red l c h)) {\n    color: oklch(from var(--label-color, #e8edfb) max(l, 0.78) c h);\n  }\n}\n\n#TextAreaChatLog#TextAreaChatLog .ChatMessageName:hover {\n  color: var(--bcgo-ink);\n  outline: none;\n  text-decoration: underline;\n  text-shadow: none;\n}\n\n#TextAreaChatLog#TextAreaChatLog .ChatMessageWhisper {\n  background: none;\n  color: var(--bcgo-pale);\n  font-style: normal;\n}\n\n.ReplyButton {\n  background: var(--bcgo-ear) center / 100% no-repeat;\n  color: transparent;\n  height: 0.95em;\n  margin: 0 0.35em 0 0;\n  overflow: hidden;\n  vertical-align: -0.12em;\n  width: 0.95em;\n}\n\n.ChatMessage:not(.ChatMessageWhisper) > .ReplyButton {\n  background-image: var(--bcgo-arrow-back-up);\n}\n\n.ReplyButton:hover {\n  filter: brightness(1.3);\n}\n\n#TextAreaChatLog .chat-room-metadata {\n  color: var(--bcgo-muted);\n  line-height: 1;\n  margin-left: 0.5em;\n  margin-right: 0;\n  padding-top: 0.22em;\n}\n\n/* When it was said, and by which number, shows under the mouse. */\n@media (hover: hover) {\n  #TextAreaChatLog .ChatMessage:not(.chat-room-sep) > .chat-room-metadata {\n    opacity: 0;\n    transition: opacity 0.12s;\n  }\n\n  #TextAreaChatLog .ChatMessage:is(:hover, :focus-within) > .chat-room-metadata {\n    opacity: 1;\n  }\n}\n\n#TextAreaChatLog .chat-room-time {\n  font-size: 0.7em;\n  font-style: normal;\n}\n\n#TextAreaChatLog .chat-room-sender {\n  font-size: 0.5em;\n  opacity: 0.8;\n}\n\n.chat-room-message-reply {\n  background: none;\n  border-left: 1px solid var(--bcgo-light);\n  color: var(--bcgo-muted);\n  line-height: 1.3;\n  margin-block: 0.1em;\n  padding: 0.15em 0.5em;\n}\n\n.chat-room-message-reply::before {\n  content: none;\n}\n\n#TextAreaChatLog .chat-room-message-popup {\n  background: rgb(9 11 20 / 95%);\n  border: 0;\n  box-shadow: 0 0 0.6em 0.5em rgb(9 11 20 / 95%);\n}\n\n#TextAreaChatLog .chat-room-message-popup > button {\n  border: 0;\n  color: var(--bcgo-muted);\n}\n\n#TextAreaChatLog#TextAreaChatLog .chat-room-message-popup > button:hover {\n  background: var(--bcgo-glow);\n  color: var(--bcgo-pale);\n}\n\n.ChatMessage:focus,\n.ChatMessage:has(:focus-visible) {\n  background: linear-gradient(90deg, transparent, rgb(139 92 246 / 22%) 8%, transparent);\n}\n\n#TextAreaChatLog a,\n#TextAreaChatLog#TextAreaChatLog > .chat-room-changelog a,\n#TextAreaChatLog#TextAreaChatLog > .chat-room-mods-list a {\n  color: #8fc2ff;\n}\n\n#TextAreaChatLog a:visited,\n#TextAreaChatLog#TextAreaChatLog > .chat-room-changelog a:visited,\n#TextAreaChatLog#TextAreaChatLog > .chat-room-mods-list a:visited {\n  color: var(--bcgo-pale);\n}\n\n/* The name of the room, above everything that was said in it */\n\n#TextAreaChatLog .chat-room-sep {\n  background: linear-gradient(rgb(11 13 23 / 92%) 78%, rgb(11 13 23 / 0%));\n  border: 0 !important;\n  font-size: 1em;\n  margin-block: 0 0.1em;\n  padding: 0.1em 0.4em 0.5em !important;\n  top: 0;\n}\n\n.chat-room-sep-div {\n  background: none;\n  gap: 0.1em;\n  grid-template-columns: auto min-content;\n  justify-content: start;\n  justify-items: start;\n  margin-right: 0;\n}\n\n#TextAreaChatLog#TextAreaChatLog .chat-room-sep-div > button {\n  background: none;\n  color: var(--bcgo-ink);\n  font-size: 1.42em;\n  font-weight: 300;\n  line-height: 1.25;\n  text-align: left;\n  width: auto;\n}\n\n.chat-room-sep-header.chat-room-sep-header {\n  align-items: baseline;\n  flex-wrap: wrap;\n  justify-content: flex-start;\n}\n\n/* How many are here, next to the name of the room you are in */\n.chat-room-sep-last .chat-room-sep-header::after {\n  color: var(--bcgo-soft);\n  content: var(--bcgo-people, '');\n  font-size: 0.66em;\n  font-weight: 400;\n  margin-left: 0.7em;\n}\n\n.chat-room-sep-collapse.chat-room-sep-collapse[aria-expanded] {\n  background: var(--bcgo-chevron-down) center / 0.75em no-repeat !important;\n  color: transparent !important;\n  min-width: 1.2em;\n  order: 1;\n}\n\n.chat-room-sep-collapse.chat-room-sep-collapse[aria-expanded='false'] {\n  background-image: var(--bcgo-chevron-right) !important;\n}\n\n#TextAreaChatLog#TextAreaChatLog .chat-room-sep-image {\n  align-self: center;\n  background: var(--bcgo-muted);\n  height: 0.6em;\n  margin-right: 0.4em;\n  width: 0.6em;\n}\n\n/* News and the list of addons */\n\n#TextAreaChatLog#TextAreaChatLog > .chat-room-changelog,\n#TextAreaChatLog#TextAreaChatLog > .chat-room-mods-list {\n  background: none;\n  border: 0;\n  border-left: 1px solid var(--bcgo-light);\n  margin-block: 0.4em;\n}\n\n.chat-room-changelog-image {\n  border: 0;\n}\n\n#TextAreaChatLog#TextAreaChatLog .chat-room-changelog-button > .button-label {\n  color: var(--bcgo-pale);\n}\n\n.chat-room-friendrequest-buttons button {\n  background: var(--bcgo-under) 0 100% / 100% 1px no-repeat;\n  border: 0;\n  color: var(--bcgo-pale);\n}\n\n.chat-room-friendrequest-buttons button:hover {\n  background: var(--bcgo-glow);\n}\n\n/* Replying, and the box to write in */\n\n#chat-room-reply-indicator#chat-room-reply-indicator {\n  gap: 0.3em;\n  margin: 0 min(1.4dvh, 0.7dvw) var(--gap-size);\n}\n\n#TextAreaChatLog#TextAreaChatLog ~ #chat-room-reply-indicator > * {\n  background: none;\n  border: 0;\n  color: var(--bcgo-pale);\n  min-height: 1.6em;\n}\n\n#chat-room-reply-indicator-text .button-label {\n  padding-left: 0.5em;\n}\n\n#chat-room-reply-indicator-close::before {\n  background: var(--bcgo-x) center / 60% no-repeat;\n  content: '';\n  display: block;\n  height: 100%;\n}\n\n/* A line to write on */\n#TextAreaChatLog#TextAreaChatLog ~ #chat-room-bot {\n  background: var(--bcgo-under) 0 100% / 100% 1px no-repeat;\n  border: 1px solid transparent;\n  border-width: 1px 0;\n  box-shadow: none;\n  color: var(--bcgo-ink);\n  margin: 0 min(1.4dvh, 0.7dvw) calc(var(--gap-size) * 1.4 - 2px);\n  outline: none;\n}\n\n#TextAreaChatLog#TextAreaChatLog ~ #chat-room-bot:has(#InputChat:focus) {\n  background-image: linear-gradient(90deg, var(--bcgo-light), rgb(167 139 250 / 25%));\n  background-size: 100% 2px;\n}\n\n#TextAreaChatLog#TextAreaChatLog ~ #chat-room-bot:has(#InputChat:invalid) {\n  background-image: linear-gradient(90deg, var(--bcgo-danger), rgb(252 165 165 / 25%));\n}\n\n/* While whispering, soft light lies behind what is written. */\n&[data-bcgo-whisper] #TextAreaChatLog#TextAreaChatLog ~ #chat-room-bot {\n  background:\n    linear-gradient(90deg, var(--bcgo-pale), rgb(201 187 255 / 25%)) 0 100% / 100% 2px no-repeat,\n    linear-gradient(transparent, rgb(139 92 246 / 34%));\n}\n\n#InputChat#InputChat {\n  field-sizing: content; /* one line high, until there is more to say */\n  width: 100%;\n  background: none !important;\n  border: 0;\n  border-radius: 0;\n  box-shadow: none;\n  color: var(--bcgo-ink);\n  padding: calc((var(--button-size) - 1.32em) / 2) 0.4em;\n}\n\n#InputChatLength {\n  color: var(--bcgo-muted);\n  font-size: 0.7em;\n}\n\n#chat-room-buttons-div {\n  border: 0 !important;\n}\n\n#chat-room-buttons-collapse {\n  background: var(--bcgo-chevron-left) center / 1.1em no-repeat;\n  color: transparent;\n  width: 1.5em;\n}\n\n#chat-room-buttons-collapse[aria-expanded='true'] {\n  background-image: var(--bcgo-chevron-right);\n}\n\n#chat-room-buttons {\n  gap: min(0.6dvh, 0.3dvw);\n  padding: min(0.7dvh, 0.35dvw);\n}\n\n.chat-room-button {\n  background: none;\n  height: min(4.6dvh, 2.3dvw);\n  width: min(4.6dvh, 2.3dvw);\n}\n\n.chat-room-button:hover {\n  background: var(--bcgo-glow);\n}\n\n.chat-room-button::before {\n  background-blend-mode: normal;\n  background-color: transparent !important;\n  background-size: 76%;\n  filter: invert(1) hue-rotate(180deg);\n  mask: none !important;\n}\n\n#chat-room-send::before {\n  background: var(--bcgo-send) 45% center / 68% no-repeat !important;\n  filter: none;\n}\n";

// src/look/css/controls.css
	var controls_default = "/* Buttons, fields and lists on every screen. All files here are put inside one rule for the\n   whole page, and are only there while the look is switched on. Nothing has a box: a button is\n   its word or its icon, and soft light behind it shows what the mouse is on. */\n\nfont-family: var(--bcgo-letters), sans-serif;\n\n--bcgo-glow: radial-gradient(\n  closest-side,\n  rgb(139 92 246 / 64%),\n  rgb(139 92 246 / 29%) 55%,\n  rgb(139 92 246 / 8%) 80%,\n  transparent\n);\n--bcgo-glow-row: linear-gradient(\n  90deg,\n  transparent,\n  rgb(139 92 246 / 42%) 8%,\n  rgb(139 92 246 / 20%) 60%,\n  transparent\n);\n--bcgo-under: linear-gradient(90deg, rgb(238 241 251 / 38%), rgb(238 241 251 / 8%));\n\n/* ------------------------------------------------------------------------- buttons */\n\n[screen-generated],\n.screen,\n.dark-label,\n.light-label {\n  color: var(--bcgo-ink);\n}\n\n.button {\n  --button-color: transparent;\n  --disabled-color: transparent;\n  --hover-color: transparent;\n  --active-color: transparent;\n  --checked-color: transparent;\n}\n\n.button-styling {\n  background: none;\n  border-color: transparent;\n  border-radius: 0;\n  color: var(--bcgo-ink);\n  font-weight: 400;\n  isolation: isolate;\n  transition: color 0.12s;\n\n  /* The light. The game has this part, too: as the dark edge of a button that is pressed. */\n  &::before {\n    background: var(--light, none);\n    border: 0 !important;\n    content: '';\n    inset: calc(-1 * var(--reach-y, 0.14em)) calc(-1 * var(--reach-x, 0.2em));\n    opacity: var(--light-at-rest, 0);\n    pointer-events: none;\n    position: absolute;\n    transition: opacity 0.16s;\n    z-index: -1;\n  }\n}\n\n.button-styling {\n  --light: var(--bcgo-glow);\n}\n\n/* Our icons have some room around them, which small ones do not need. */\n.button-icon,\n.contextual-menu-item .button-image {\n  scale: 1.35;\n}\n\n.button-styling > .button-label {\n  background-color: transparent !important;\n}\n\n/* The words begin next to their icon, so that a column of them has one edge. */\n.button-label-right {\n  text-align: left;\n}\n\n/* Room for the tails of letters such as g and y, which the game cuts off. */\n.button-label-center,\n.button-label-left,\n.button-label-right,\n.layering-pair-text,\n#dialog-activity-status,\n#dialog-crafted-status,\n#dialog-crafted-footer,\n[id^='key-name-'],\n[id^='key-contexts-'],\n#chat-search-search-menu .element-settings-label.element-settings-label,\n#chat-search-room-grid .chat-search-room .chat-search-room-name {\n  margin-block: -0.2em;\n  padding-block: 0.2em;\n}\n\n/* What is chosen keeps some of the light. */\n.button-styling[aria-checked='true'],\n.button-styling[aria-selected='true'],\n.button-styling[aria-expanded='true'] {\n  --light-at-rest: 0.62;\n  color: var(--bcgo-pale);\n}\n\n@media (hover: hover) {\n  .button-styling:hover:not(:disabled, [aria-disabled='true']) {\n    --light-at-rest: 1;\n    color: var(--bcgo-pale);\n  }\n}\n\n.button-styling:active,\n.button-styling[data-active] {\n  --light-at-rest: 0.7;\n}\n\n.button-styling:disabled,\n.button-styling[aria-disabled='true'] {\n  background: none !important;\n  color: rgb(142 152 184 / 70%);\n}\n\n.button-styling:disabled > .button-image,\n.button-styling[aria-disabled='true'] > .button-image {\n  opacity: 0.4;\n}\n\n.button:focus-visible {\n  border-radius: 0.2em;\n  box-shadow: none;\n  outline: 2px solid var(--bcgo-light);\n}\n\n.button-tooltip,\n[role='tooltip'] {\n  background: rgb(9 11 20 / 93%);\n  border: 0;\n  border-radius: 0.6em;\n  box-shadow: 0 0 0.9em 0.7em rgb(9 11 20 / 93%);\n  color: var(--bcgo-ink);\n}\n\n/* Our own words that can be pressed */\n.bcgo-word {\n  align-items: center;\n  background: none;\n  border: 0;\n  color: var(--bcgo-ink);\n  cursor: pointer;\n  display: inline-flex;\n  font: inherit;\n  gap: 0.5em;\n  isolation: isolate;\n  padding: 0;\n  position: relative;\n  text-align: left;\n  transition: color 0.12s;\n  white-space: nowrap;\n\n  &::before {\n    background: var(--bcgo-glow);\n    content: '';\n    inset: -0.12em -1.1em;\n    opacity: 0;\n    pointer-events: none;\n    position: absolute;\n    transition: opacity 0.16s;\n    z-index: -1;\n  }\n\n  &[aria-pressed='true'] {\n    color: var(--bcgo-pale);\n  }\n\n  &:focus-visible {\n    border-radius: 0.2em;\n    outline: 2px solid var(--bcgo-light);\n    outline-offset: 0.15em;\n  }\n\n  &:disabled {\n    cursor: default;\n  }\n\n  &[hidden] {\n    display: none;\n  }\n}\n\n@media (hover: hover) {\n  .bcgo-word:hover:not(:disabled) {\n    color: var(--bcgo-pale);\n\n    &::before {\n      opacity: 1;\n    }\n  }\n}\n\n/* ------------------------------------------------------- fields, lists, ticks, sliders */\n\n/* A field is a line to write on. */\ninput:not([type='range'], [type='checkbox'], [type='radio'], [type='color']),\ntextarea,\nselect,\n.custom-select {\n  background: var(--bcgo-under) 0 100% / 100% 1px no-repeat;\n  border: 0;\n  border-radius: 0;\n  color: var(--bcgo-ink);\n  color-scheme: dark;\n  outline: none;\n  transition: background-size 0.2s;\n}\n\n:is(input, textarea, select):focus:not([type='range'], [type='checkbox']) {\n  background-image: linear-gradient(90deg, var(--bcgo-light), rgb(167 139 250 / 25%));\n  background-size: 100% 2px;\n}\n\n:is(input, textarea)::placeholder {\n  color: var(--bcgo-muted);\n  opacity: 1;\n}\n\n:is(input, textarea, select):disabled {\n  color: var(--bcgo-muted);\n  opacity: 1;\n}\n\n:is(input, textarea, select):invalid:not(:disabled, :read-only) {\n  background-image: linear-gradient(90deg, var(--bcgo-danger), rgb(252 165 165 / 20%));\n  background-size: 100% 2px;\n  box-shadow: none;\n}\n\nselect:hover:not(:disabled) {\n  color: var(--bcgo-pale);\n}\n\noption {\n  background: #0f1220;\n  color: var(--bcgo-ink);\n}\n\n/* A ring, with a tick in it when it is on */\n.checkbox,\ninput[type='checkbox'] {\n  appearance: none;\n  background: none;\n  border: 0;\n  position: relative;\n}\n\n.checkbox::before,\ninput[type='checkbox']::before {\n  background: none;\n  border: max(1px, 0.055em) solid rgb(238 241 251 / 45%);\n  border-radius: 50%;\n  box-sizing: border-box;\n  clip-path: none;\n  content: '';\n  display: block !important;\n  height: auto;\n  inset: 13%;\n  position: absolute;\n  transform: none;\n  transition:\n    border-color 0.12s,\n    box-shadow 0.16s;\n  visibility: visible;\n  width: auto;\n}\n\n.checkbox:hover,\ninput[type='checkbox']:hover {\n  background: none;\n}\n\n.checkbox:hover:not(:disabled)::before,\ninput[type='checkbox']:hover:not(:disabled)::before {\n  border-color: var(--bcgo-pale);\n  box-shadow: 0 0 0.6em 0.25em rgb(139 92 246 / 60%);\n}\n\n.checkbox:checked,\ninput[type='checkbox']:checked {\n  background: var(--bcgo-tick) 54% 40% / 84% no-repeat;\n}\n\n.checkbox:checked::before,\ninput[type='checkbox']:checked::before {\n  background: none;\n  border-color: rgb(94 234 212 / 38%);\n}\n\n.checkbox:disabled,\ninput[type='checkbox']:disabled {\n  opacity: 0.45;\n}\n\n.range-input::-webkit-slider-runnable-track {\n  background: rgb(238 241 251 / 24%);\n  border: 0;\n  border-radius: 1em;\n  height: 0.12em;\n}\n\n.range-input::-moz-range-track {\n  background: rgb(238 241 251 / 24%);\n  border: 0;\n  border-radius: 1em;\n  height: 0.12em;\n}\n\n.range-input::-moz-range-progress {\n  background: var(--bcgo-light);\n  border-radius: 1em;\n  height: 0.12em;\n}\n\n.range-input:not([data-thumb])::-webkit-slider-thumb {\n  background: var(--bcgo-pale);\n  border: 0;\n  border-radius: 50%;\n  box-shadow: 0 0 0.7em 0.2em rgb(139 92 246 / 70%);\n  height: 0.6em;\n  margin-top: -0.24em;\n  width: 0.6em;\n}\n\n.range-input:not([data-thumb])::-moz-range-thumb {\n  background: var(--bcgo-pale);\n  border: 0;\n  border-radius: 50%;\n  box-shadow: 0 0 0.7em 0.2em rgb(139 92 246 / 70%);\n  height: 0.6em;\n  width: 0.6em;\n}\n\n.scroll-box,\ntextarea {\n  scrollbar-color: rgb(167 139 250 / 45%) transparent;\n  scrollbar-width: thin;\n}\n\n.dropdown {\n  background: linear-gradient(rgb(11 13 23 / 98%) 90%, rgb(11 13 23 / 80%));\n  border: 0;\n  box-shadow: 0 1.2em 2.5em rgb(0 0 0 / 60%);\n  color: var(--bcgo-ink);\n}\n\n.dropdown-checkbox-grid:hover {\n  color: var(--bcgo-pale);\n}\n";

// src/look/css/dialogs.css
	var dialogs_default = "/* What opens next to somebody who was clicked, and everything that pops up. */\n\n.dialog-status,\n.dialog-crafted-info,\n#dialog-owner-rules-grid {\n  color: var(--bcgo-ink);\n}\n\n/* What can be said or done: a list of words */\n.dialog-dialog-button {\n  --light: var(--bcgo-glow-row);\n  --reach-x: 0.8em;\n  --reach-y: 0px;\n  text-align: left;\n}\n\n/* Pictures of faces are black lines, except for a few red signs. */\n:is(.dialog-expression-grid, #dialog-expression-menu-left) .button-image {\n  filter: invert(1) hue-rotate(180deg);\n}\n\n/* Things to choose from: a picture in soft grey light, with its name under it */\n.dialog-grid-button:has(.button-image):not(\n    .dialog-dialog-button,\n    .dialog-expression-grid .dialog-grid-button\n  ) {\n  --plate: #9aa2b8;\n  --light: linear-gradient(var(--plate), var(--plate));\n  --light-at-rest: 1;\n\n  &::before {\n    inset: 0 0 13%;\n    mask:\n      linear-gradient(90deg, transparent, #000 13%, #000 87%, transparent),\n      linear-gradient(transparent, #000 13%, #000 87%, transparent);\n    mask-composite: intersect;\n    transition: none;\n  }\n\n  /* The soft light, around the picture */\n  &::after {\n    background: var(--bcgo-glow);\n    content: '';\n    inset: -16% -26%;\n    opacity: 0;\n    pointer-events: none;\n    position: absolute;\n    transition: opacity 0.16s;\n    z-index: -2;\n  }\n\n  &[aria-checked='true'] {\n    --plate: #b3a6ea;\n\n    &::after {\n      opacity: 0.8;\n    }\n  }\n\n  &[aria-disabled='true']::before,\n  &:disabled::before {\n    opacity: 0.55;\n  }\n\n  > .button-label {\n    background: linear-gradient(transparent, rgb(9 11 20 / 72%) 34%) !important;\n    bottom: 0;\n    box-sizing: border-box;\n    left: 0;\n    padding: 0.55em 0.2em 0.25em;\n    width: 100%;\n  }\n}\n\n@media (hover: hover) {\n  .dialog-grid-button:hover:not(:disabled, [aria-disabled='true'])::after {\n    opacity: 1 !important;\n  }\n}\n\n.dialog-grid-button[data-craft] > .button-label {\n  color: var(--bcgo-amber);\n}\n\n.dialog-grid-button.dialog-grid-button[data-permission='Favorite']:has(.button-image) {\n  --plate: #83c9ad;\n}\n\n.dialog-grid-button.dialog-grid-button[data-permission='Limited']:has(.button-image) {\n  --plate: #dba56b;\n}\n\n.dialog-grid-button.dialog-grid-button[data-permission='Block']:has(.button-image) {\n  --plate: #d47f86;\n}\n\n/* The parts of somebody that can be clicked: a small ring for each */\n\n.dialog-focus-grid [role='radiogroup'] {\n  border: 0;\n}\n\n.dialog-focus-grid [role='radio'] {\n  --ring: rgb(238 241 251 / 55%);\n  background: radial-gradient(\n    circle closest-side,\n    transparent 0.09em,\n    var(--ring) 0.11em 0.15em,\n    transparent 0.18em\n  );\n  border: 0;\n}\n\n.dialog-focus-grid [role='radio'][data-blocked] {\n  --ring: rgb(252 165 165 / 85%);\n}\n\n.dialog-focus-grid [role='radio'][data-equipped] {\n  --ring: rgb(252 211 77 / 85%);\n}\n\n.dialog-focus-grid [role='radio']:hover,\n.dialog-focus-grid [role='radio'][aria-checked='true'] {\n  background: var(--bcgo-glow);\n  border: 0;\n}\n\n/* Small menus of the right mouse button */\n\n.contextual-menu,\n.contextual-menu[data-colortheme^='dark'],\n.contextual-menu[data-colortheme^='dark'] .contextual-menu {\n  background: rgb(11 13 23 / 96%);\n  border: 0;\n  border-radius: 0.8em;\n  box-shadow: 0 0 1.6em 0.9em rgb(11 13 23 / 96%);\n  color: var(--bcgo-ink);\n}\n\n.contextual-menu .contextual-menu-item:hover:not([disabled], [aria-disabled='true']),\n.contextual-menu[data-colortheme^='dark']\n  .contextual-menu-item:hover:not([disabled], [aria-disabled='true']) {\n  background: var(--bcgo-glow-row);\n}\n\n.contextual-menu-section {\n  color: var(--bcgo-muted);\n}\n\n.contextual-menu .contextual-menu-separator {\n  background: linear-gradient(90deg, rgb(238 241 251 / 24%), transparent) !important;\n}\n\n/* Notices at the top left */\n\n.toast-container {\n  --accent-error: var(--bcgo-danger);\n  --accent-info: #8fc2ff;\n  --accent-success: var(--bcgo-success);\n  --accent-warning: var(--bcgo-amber);\n  --bg-error: linear-gradient(90deg, rgb(9 11 20 / 95%) 70%, rgb(9 11 20 / 60%));\n  --bg-info: linear-gradient(90deg, rgb(9 11 20 / 95%) 70%, rgb(9 11 20 / 60%));\n  --bg-success: linear-gradient(90deg, rgb(9 11 20 / 95%) 70%, rgb(9 11 20 / 60%));\n  --bg-warning: linear-gradient(90deg, rgb(9 11 20 / 95%) 70%, rgb(9 11 20 / 60%));\n}\n\n.toast {\n  border: 0;\n  border-left: 0.12em solid var(--accent-color);\n  border-radius: 0;\n  box-shadow: 0 0 1.4em 0.5em rgb(9 11 20 / 55%);\n  color: var(--bcgo-ink);\n}\n\n.toast-title {\n  color: var(--accent-color);\n}\n\n.toast .progress-bar {\n  accent-color: var(--accent-color);\n  background: transparent;\n  color: var(--accent-color);\n  opacity: 0.6;\n}\n\n.toast .progress-bar::-webkit-progress-bar {\n  background: transparent;\n}\n\n.toast .progress-bar::-webkit-progress-value {\n  background: var(--accent-color);\n}\n\n.toast .progress-bar::-moz-progress-bar {\n  background: var(--accent-color);\n}\n\n.bc-fullscreen-button {\n  background: none;\n  border: 0;\n  filter: drop-shadow(0 0 0.3em rgb(9 11 20 / 90%));\n}\n\n.screen-loading {\n  background: #0b0d17;\n  color: var(--bcgo-ink);\n  text-shadow: none;\n}\n";

// src/look/css/pages.css
	var pages_default = "/* Pages that are made of the page's own parts, one after the other. They lie in the dark, so\n   black text is light, and pale paper is not there at all. */\n\n/* The row of buttons at the top is smaller. One --bcgo-u is one pixel of the game's picture. */\n.screen-header,\n.screen-hgroup,\n.dialog-root {\n  --menu-button-size: calc(70 * var(--bcgo-u));\n}\n\ndialog::backdrop {\n  background: rgb(9 11 20 / 66%);\n}\n\ndialog:focus {\n  outline: none;\n}\n\n/* What lies over a page has no edge: the page gets dark around it. */\n.friend-list-actions-menu,\n.friend-list-beep-dialog,\n#keybind-modal,\n#keybind-help-sheet,\n#preference-scripts-help-overlay,\n#wardrobe-preview-overlay,\n#chat-room-map-view-dialog-menu,\n#color-picker.color-picker-root,\n#color-picker.room-custom-color-picker,\n#color-picker.chat-room-map-view-color-picker,\n.color-picker-dropdown > [role='menu'] {\n  background: rgb(9 11 20 / 95%);\n  border: 0;\n  box-shadow: 0 0 1.6em 1.2em rgb(9 11 20 / 95%);\n  color: var(--bcgo-ink);\n}\n\n/* Lists that open */\n\n.searchable-dropdown {\n  --active-color: rgb(139 92 246 / 40%);\n  --background-color: #0c0e19;\n  --border-color: transparent;\n  --disabled-color: rgb(154 166 198 / 60%);\n  --disabled-text-color: var(--bcgo-muted);\n  --empty-color: var(--bcgo-muted);\n  --header-color: #0c0e19;\n  --hover-color: rgb(139 92 246 / 30%);\n  --placeholder-color: var(--bcgo-muted);\n  --selected-color: rgb(139 92 246 / 26%);\n  color: var(--bcgo-ink);\n}\n\n.searchable-dropdown-trigger {\n  background: var(--bcgo-under) 0 100% / 100% 1px no-repeat;\n  color: var(--bcgo-ink);\n}\n\n.searchable-dropdown-trigger:hover:not(:disabled) {\n  background-color: transparent;\n  color: var(--bcgo-pale);\n}\n\n.searchable-dropdown-trigger:disabled {\n  background-color: transparent;\n}\n\n.searchable-dropdown-popup {\n  box-shadow: 0 0.6em 1.4em 0.6em rgb(9 11 20 / 90%);\n}\n\n.element-button-group {\n  background: none;\n  border: 0;\n  overflow: visible;\n}\n\n.element-button-group-button {\n  background: none;\n  border-color: transparent;\n}\n\n.element-button-group-button:disabled {\n  opacity: 0.5;\n}\n\n.element-button-group-button[aria-checked='true'] {\n  border-color: transparent !important;\n}\n\n/* Preferences */\n\n#preference-subscreen-hgroup,\n#chatroom-admin-subscreen-hgroup,\n#chat-admin-screen-hgroup,\n#chat-block-item-screen,\n#chat-block-item-screen-hgroup,\n#online-profile-screen-hgroup,\n#title-subscreen-hgroup,\n#disclaimer-screen-h1,\n.disclaimer-text,\n.preference-scripts-text,\n.room-custom-intro,\n.room-custom-hint {\n  color: var(--bcgo-ink);\n}\n\n[id^='preference'] {\n  color: var(--bcgo-ink);\n}\n\n.screen-hgroup h1 {\n  font-size: 1.3em;\n  font-weight: 300;\n}\n\n.preference-button-grid .button-label {\n  font-size: 1.05em;\n}\n\n.preference-settings-divider {\n  border-bottom-color: rgb(238 241 251 / 14%);\n}\n\n/* The line under the mouse lights up. No line has a background of its own. */\n.preference-settings-grid.preference-settings-grid.preference-settings-grid > * {\n  background: none;\n\n  &:hover {\n    background: linear-gradient(90deg, transparent, rgb(139 92 246 / 22%) 6%, transparent);\n  }\n}\n\n.preference-difficulty-level-selected {\n  --light-at-rest: 0.62;\n  color: var(--bcgo-pale);\n}\n\n.preference-difficulty-change-disabled {\n  background: none;\n  color: var(--bcgo-muted);\n}\n\n.preference-settings-word-pair {\n  background: var(--bcgo-under) 0 100% / 100% 1px no-repeat;\n  border: 0;\n}\n\n.preference-visibility-warning {\n  background: none;\n  border: 0;\n  color: var(--bcgo-amber);\n}\n\n.preference-visibility-preview,\n.preference-visibility-preview-label {\n  border: 0;\n}\n\n.preference-visibility-locked,\n#preference-general-hardcore-warning,\n#preference-scripts-warning-title,\n#title-subscreen-status {\n  color: var(--bcgo-danger);\n}\n\n.preference-scripts-row-divider {\n  border-top-color: rgb(238 241 251 / 14%);\n}\n\n.preference-scripts-column-divider {\n  border-left-color: rgb(238 241 251 / 14%);\n}\n\n#keybind-main-content {\n  --border-color: rgb(238 241 251 / 14%);\n  --conflict-color: var(--bcgo-danger);\n  --text-color: var(--bcgo-ink);\n}\n\n#keybind-search-input,\n#keybind-search-mode-dropdown {\n  border: 0;\n}\n\n/* Titles */\n\n.title-button[active] {\n  --light-at-rest: 0.62;\n  color: var(--bcgo-pale);\n}\n\n/* Friends and messages */\n\n#friend-list-subscreen {\n  --border-color: rgb(238 241 251 / 14%);\n  --image-color: var(--bcgo-ink);\n  --inactive-button-color: transparent;\n  --text-color: var(--bcgo-ink);\n\n  background: rgb(9 11 20 / 86%);\n  border: 0;\n}\n\n#friend-list-search-input {\n  height: min(5.6dvh, 2.8dvw);\n}\n\n.friend-list-row:hover,\n.friend-list-link:hover,\n.friend-list-link:hover * {\n  color: var(--bcgo-pale);\n}\n\n.friend-list-row:hover .friend-list-icon-monochrome {\n  background-color: var(--bcgo-pale);\n}\n\n.friend-list-pending,\n.friend-list-link:disabled,\n.friend-list-link:disabled * {\n  color: var(--bcgo-muted);\n}\n\n.friend-list-beep-dialog {\n  --hint-color: var(--bcgo-muted);\n}\n\n.friend-list-beep-chat-log {\n  background: none;\n}\n\n.friend-list-beep-chat-input-field {\n  border: 0;\n}\n\n.friend-list-beep-chat-send::before {\n  background: var(--bcgo-light);\n}\n\n.friend-list-beep-scroll-btn,\n.friend-list-beep-scroll-btn:hover,\n.friend-list-beep-chat-actions,\n.friend-list-beep-reply-preview,\n.friend-list-beep-reaction-picker {\n  background: #10121f;\n  border-color: transparent;\n  color: var(--bcgo-ink);\n}\n\n.friend-list-beep-chat-quote {\n  background: none;\n  border-left-color: var(--bcgo-light);\n}\n\n.friend-list-beep-unread-badge {\n  background: var(--bcgo-violet);\n}\n\n.friend-list-beep-reaction-chip[aria-checked='true'] {\n  background: var(--bcgo-glow);\n  color: var(--bcgo-pale);\n}\n\n.friend-list-beep-chat-toolbar-btn:not([aria-disabled='true']):hover,\n.friend-list-beep-reaction-chip:not([aria-disabled='true']):hover,\n.friend-list-beep-chat-entry:hover .friend-list-beep-chat-type-message,\n.friend-list-beep-chat-entry:focus-within .friend-list-beep-chat-type-message {\n  background: rgb(139 92 246 / 18%);\n}\n\n.friend-list-beep-chat-sender {\n  text-shadow: none;\n}\n\n/* Colours */\n\n#chat-room-map-view-color-picker-backdrop#chat-room-map-view-color-picker-backdrop {\n  background: #0c0e19;\n}\n\n#color-picker .screen-hgroup.screen-hgroup.screen-hgroup.screen-hgroup,\n#color-picker .color-picker.color-picker label > span {\n  color: var(--bcgo-ink) !important;\n}\n\n.color-picker-dropdown > output,\n.color-picker-dropdown > [role='menu'] label > span {\n  background-color: transparent;\n  border-color: transparent;\n  color: var(--bcgo-ink);\n  text-shadow: none;\n}\n\n.color-picker > *:nth-child(5) select {\n  color: var(--bcgo-ink) !important;\n}\n\n/* The order of layers */\n\n#layering {\n  background: none;\n}\n\n#layering fieldset {\n  border-color: transparent;\n}\n\n#layering :is(h1, h2, legend) {\n  text-align: left;\n}\n\n#layering :is(h2, legend) {\n  color: var(--bcgo-pale);\n  font-weight: 300;\n}\n\n#layering input[type='number'],\n#layering input[type='number']:focus,\n.layering-input-unfocused {\n  background-color: transparent !important;\n}\n\n#layering input[type='number'] {\n  box-sizing: border-box;\n  height: calc(48.5 * var(--bcgo-u));\n}\n\n#layering input[type='number']:invalid {\n  color: var(--bcgo-danger);\n}\n\n.layering-pair:not(:has(input:disabled)) > .layering-pair-text:hover {\n  color: var(--bcgo-pale);\n}\n\n.layering-button-pink[data-pose] {\n  --light: radial-gradient(closest-side, rgb(244 114 182 / 48%), transparent);\n  --light-at-rest: 1;\n}\n\n.layering-tabs .layering-tab-button.layering-tab-active {\n  --light-at-rest: 0.62;\n  background: none;\n  border: 0;\n  color: var(--bcgo-pale);\n}\n\n/* Making things */\n\n.crafting-panel {\n  background: none;\n}\n\n.crafting-label:not(:has(:disabled)) > span:hover {\n  color: var(--bcgo-pale);\n}\n\n.crafting-label:has(:disabled) {\n  color: var(--bcgo-muted);\n}\n\n.crafting-property-list-item,\n.crafting-property-value input {\n  background-color: transparent;\n}\n\n.crafting-property-button {\n  color: var(--bcgo-ink);\n}\n\n.crafting-property-add {\n  color: var(--bcgo-teal);\n}\n\n.crafting-property-remove {\n  color: var(--bcgo-danger);\n}\n\n.crafting-image-stack > * {\n  background: transparent;\n}\n\n#crafting-slot-screen[data-mode='Reorder'] .crafting-slot-button[aria-checked='true'] {\n  --light: radial-gradient(closest-side, rgb(252 211 77 / 50%), transparent);\n  --light-at-rest: 1;\n}\n\n#crafting-slot-screen[data-mode='Delete'] .crafting-slot-button[aria-checked='true'] {\n  --light: radial-gradient(closest-side, rgb(248 113 113 / 60%), transparent);\n  --light-at-rest: 1;\n}\n\nfieldset[name='import'] > input[type='file']::file-selector-button {\n  background: none;\n  border: 0;\n  color: var(--bcgo-pale);\n}\n\nfieldset[name='import'] > output {\n  border-color: transparent;\n}\n\n.tooltip-container {\n  background: var(--bcgo-hint);\n  border-top-color: transparent;\n}\n\n.label-highlight {\n  background: rgb(252 211 77 / 30%);\n}\n\n/* Saved outfits */\n\n#wardrobe-screen-header {\n  background: none;\n}\n\n.wardrobe-slot-button.wardrobe-slot-preview .button-label {\n  background: linear-gradient(transparent, rgb(9 11 20 / 72%) 34%) !important;\n}\n\n.wardrobe-slot-button.wardrobe-slot-preview:hover {\n  outline-color: var(--bcgo-light);\n}\n\n/* Rooms with a map */\n\n#chat-room-map-view-panel-editor[data-is-admin='true'] {\n  background: rgb(9 11 20 / 72%);\n  box-shadow: 0 0 1.1em 0.7em rgb(9 11 20 / 72%);\n}\n\n#chat-room-map-view-panel-editor-search {\n  background: none;\n  border: 0;\n}\n\n#chat-room-map-view-panel-editor-items-grid,\n#chat-room-map-view-panel-editor-recent-items-grid,\n#chat-room-map-view-panel-editor-recent-items,\n#chat-room-map-view-panel-editor-selection {\n  background: #0c0e19;\n  border: 0;\n  color: var(--bcgo-ink);\n}\n\n.chat-room-map-view-item-button {\n  background: rgb(154 162 184 / 24%);\n  border-color: transparent;\n}\n\n.chat-room-map-view-item-button[aria-checked='true'] {\n  background: rgb(139 92 246 / 50%);\n  border-color: transparent;\n}\n\n.chat-room-map-view-dialog-button {\n  background: none;\n  border: 0;\n  color: var(--bcgo-ink);\n}\n\n.chat-room-map-view-dialog-button:hover {\n  background: var(--bcgo-glow-row);\n}\n\n.chat-room-map-control-btn.active {\n  background: linear-gradient(to right, rgb(139 92 246 / 60%) 50%, transparent 50%);\n}\n\n#chat-room-map-move-progress {\n  background: rgb(9 11 20 / 80%);\n  border: 0;\n}\n\n#chat-room-map-move-progress-fill {\n  background: var(--bcgo-violet);\n}\n\n/* Before the game */\n\n.login-text,\n.creation-field,\n.creation-import-row {\n  color: var(--bcgo-ink);\n}\n\n#relog-subscreen {\n  background: rgb(9 11 20 / 88%);\n}\n\n/* Choosing a title: a small page in the middle of the screen */\n\n#title-subscreen {\n  --gap: calc(12 * var(--bcgo-u));\n  font-size: calc(24 * var(--bcgo-u));\n}\n";

// src/look/css/profile.css
	var profile_default = "/* Somebody's profile: they stand at the left, and everything about them is written beside them.\n   The line under a word is its bar. One --bcgo-u is one pixel of the game's picture. */\n\n#information-sheet-screen {\n  display: block;\n  font-size: calc(24 * var(--bcgo-u));\n\n  .screen-main-container,\n  .screen-main,\n  .information-sheet {\n    display: contents;\n  }\n\n  .information-sheet-identity-name,\n  .information-sheet-permissions .dropdown-label,\n  .information-sheet-stat-label {\n    color: var(--bcgo-ink);\n  }\n\n  .information-sheet-identity-member-number,\n  .information-sheet-facts,\n  .information-sheet-since,\n  .information-sheet-duration,\n  .information-sheet-note,\n  .information-sheet-empty {\n    color: var(--bcgo-soft);\n  }\n}\n\n/* The room around them fades into the page. */\n#information-sheet-portrait {\n  height: calc(1000 * var(--bcgo-u));\n  left: calc(110 * var(--bcgo-u));\n  mask:\n    linear-gradient(90deg, transparent, #000 24%, #000 76%, transparent),\n    linear-gradient(#000 88%, transparent);\n  margin: 0;\n  mask-composite: intersect;\n  position: absolute;\n  right: auto;\n  top: 0;\n  width: calc(500 * var(--bcgo-u));\n}\n\n/* ------------------------------------------------- where else to go, as words */\n\n#information-sheet-screen .screen-header {\n  min-height: 0;\n  padding: 0;\n\n  [role='menubar'] {\n    direction: ltr;\n    display: flex;\n    gap: calc(44 * var(--bcgo-u));\n    justify-content: flex-end;\n    left: calc(48 * var(--bcgo-u));\n    position: absolute;\n    right: calc(60 * var(--bcgo-u));\n    top: calc(44 * var(--bcgo-u));\n    z-index: 1;\n  }\n\n  [role^='menuitem'] {\n    align-items: center;\n    display: flex;\n    gap: 0.4em;\n    height: calc(46 * var(--bcgo-u));\n    width: auto;\n\n    > .button-image {\n      flex: none;\n      height: calc(32 * var(--bcgo-u));\n      order: 1;\n      position: static;\n      transform: none;\n      width: calc(32 * var(--bcgo-u));\n    }\n\n    > .button-tooltip.button-tooltip {\n      background: none;\n      box-shadow: none;\n      color: inherit;\n      font-size: 1em;\n      padding: 0;\n      position: static;\n      transform: none;\n      visibility: visible;\n      white-space: nowrap;\n    }\n  }\n\n  #information-sheet-exit {\n    --reach-x: 0.4em;\n    margin-right: auto;\n\n    > .button-image {\n      content: var(--bcgo-arrow-left);\n      scale: 1;\n    }\n\n    > .button-tooltip.button-tooltip {\n      display: none;\n    }\n  }\n}\n\n/* ------------------------------------------------- what there is to know */\n\n.information-sheet-body.information-sheet-body {\n  bottom: calc(36 * var(--bcgo-u));\n  column-gap: calc(66 * var(--bcgo-u));\n  font-size: 1em;\n  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.36fr);\n  grid-template-rows: auto minmax(0, max-content) minmax(max-content, 1fr);\n  height: auto;\n  left: calc(760 * var(--bcgo-u));\n  position: absolute;\n  right: calc(60 * var(--bcgo-u));\n  row-gap: calc(34 * var(--bcgo-u));\n  top: calc(112 * var(--bcgo-u));\n\n  &[data-layout='player'] {\n    grid-template-areas:\n      'identity identity identity'\n      'skills reputation relationships'\n      'skills reputation permissions';\n  }\n\n  &[data-layout='online'] {\n    grid-template-areas:\n      'identity identity identity'\n      'reputation relationships relationships'\n      'reputation relationships relationships';\n  }\n\n  &[data-layout='npc'] {\n    grid-template-areas:\n      'identity identity identity'\n      'traits traits relationships'\n      'traits traits relationships';\n  }\n\n  &[data-layout='simple'] {\n    grid-template-areas:\n      'identity identity identity'\n      'relationships relationships relationships'\n      'relationships relationships relationships';\n  }\n}\n\n.information-sheet-identity-slot {\n  font-size: 1em;\n}\n\n.information-sheet-identity {\n  align-items: baseline;\n  column-gap: 1.2em;\n  flex-flow: row wrap;\n  padding: 0;\n  row-gap: 0.2em;\n}\n\n.information-sheet-identity-name {\n  align-items: baseline;\n  column-gap: calc(20 * var(--bcgo-u));\n  flex: 0 0 100%;\n  flex-wrap: wrap;\n  font-size: 0;\n  margin-bottom: calc(6 * var(--bcgo-u));\n}\n\n/* The game writes dots between the names, which have no part of their own. */\n#information-sheet-screen .information-sheet-identity-name {\n  > span {\n    color: var(--bcgo-soft);\n    font-size: calc(26 * var(--bcgo-u));\n  }\n\n  > span:first-child {\n    color: var(--bcgo-ink);\n    font-size: calc(96 * var(--bcgo-u));\n    font-weight: 200;\n    line-height: 1.05;\n    margin-left: calc(-4 * var(--bcgo-u));\n  }\n}\n\n.information-sheet-identity-member-number {\n  font-size: 1em;\n  font-weight: 400;\n  order: 1;\n}\n\n.information-sheet-facts,\n.information-sheet-identity > .information-sheet-since,\n.information-sheet-identity > .information-sheet-duration,\n.information-sheet-identity > .information-sheet-note {\n  font-size: 1em;\n  font-weight: 400;\n  order: 2;\n}\n\n.information-sheet-facts {\n  column-gap: 1.2em;\n  display: flex;\n  flex-wrap: wrap;\n}\n\n.information-sheet-facts .information-sheet-fact-value {\n  color: var(--bcgo-ink);\n  font-weight: 500;\n}\n\n.information-sheet-title-forced.information-sheet-title-forced {\n  color: var(--bcgo-danger);\n}\n\n.information-sheet-title-earned.information-sheet-title-earned {\n  color: var(--bcgo-pale);\n}\n\n.information-sheet-birthday.information-sheet-birthday {\n  color: var(--bcgo-rose);\n}\n\n.information-sheet-copy:active {\n  background: var(--bcgo-glow);\n}\n\n#information-sheet-tooltip {\n  background: rgb(9 11 20 / 93%);\n  border: 0;\n  border-radius: 0.6em;\n  box-shadow: 0 0 0.9em 0.7em rgb(9 11 20 / 93%);\n  color: var(--bcgo-ink);\n  font-size: calc(21 * var(--bcgo-u));\n}\n\n.information-sheet-column {\n  gap: calc(10 * var(--bcgo-u));\n  padding: 0 calc(10 * var(--bcgo-u)) calc(10 * var(--bcgo-u)) 0;\n}\n\n.information-sheet-column h3 {\n  border: 0;\n  font-size: calc(30 * var(--bcgo-u));\n  font-weight: 300;\n  letter-spacing: 0;\n  padding: 0;\n  text-align: left;\n}\n\n/* However long these are, they leave room for what is under the column beside them. */\n.information-sheet-area-skills,\n.information-sheet-area-reputation {\n  contain: size;\n}\n\n.information-sheet-relations-slot {\n  min-height: 0;\n  gap: calc(26 * var(--bcgo-u));\n}\n\n.information-sheet-owner,\n.information-sheet-lover,\n.information-sheet-empty {\n  font-size: 1em;\n  font-weight: 500;\n}\n\n.information-sheet-empty.information-sheet-empty {\n  color: var(--bcgo-muted);\n  font-weight: 400;\n}\n\n.information-sheet-ownership,\n.information-sheet-lovership {\n  align-items: baseline;\n  column-gap: 0.9em;\n  flex-flow: row wrap;\n}\n\n.information-sheet-since,\n.information-sheet-duration,\n.information-sheet-note {\n  font-size: calc(21 * var(--bcgo-u));\n  font-weight: 400;\n}\n\n/* ------------------------------------------------- the lines */\n\n.information-sheet-stat {\n  align-items: baseline;\n  column-gap: 0.6em;\n  row-gap: calc(5 * var(--bcgo-u));\n}\n\n.information-sheet-skill {\n  gap: 0;\n}\n\n.information-sheet-stat-value {\n  color: var(--bcgo-soft);\n  font-variant-numeric: tabular-nums;\n  font-weight: 400;\n}\n\n.information-sheet-bimeter,\n.information-sheet-meter,\n.information-sheet-pips {\n  background: linear-gradient(rgb(238 241 251 / 17%), rgb(238 241 251 / 17%)) 0 50% / 100%\n    calc(2 * var(--bcgo-u)) no-repeat;\n  border: 0;\n  height: calc(9 * var(--bcgo-u));\n  margin-bottom: calc(10 * var(--bcgo-u));\n}\n\n.information-sheet-pips {\n  align-items: center;\n  gap: 0;\n}\n\n.information-sheet-pip {\n  --far: 0%;\n  background: none;\n  border: 0;\n  height: calc(3 * var(--bcgo-u));\n}\n\n/* From one level to the next, the line goes from violet to teal. */\n.information-sheet-pip:nth-child(2) {\n  --far: 11%;\n}\n\n.information-sheet-pip:nth-child(3) {\n  --far: 22%;\n}\n\n.information-sheet-pip:nth-child(4) {\n  --far: 33%;\n}\n\n.information-sheet-pip:nth-child(5) {\n  --far: 44%;\n}\n\n.information-sheet-pip:nth-child(6) {\n  --far: 56%;\n}\n\n.information-sheet-pip:nth-child(7) {\n  --far: 67%;\n}\n\n.information-sheet-pip:nth-child(8) {\n  --far: 78%;\n}\n\n.information-sheet-pip:nth-child(9) {\n  --far: 89%;\n}\n\n.information-sheet-pip:nth-child(10) {\n  --far: 100%;\n}\n\n.information-sheet-pip-fill {\n  background: color-mix(in oklab, var(--bcgo-teal) var(--far), var(--bcgo-violet));\n}\n\n.information-sheet-pip-hatch {\n  background: rgb(238 241 251 / 45%);\n}\n\n/* Two-sided ones begin in the middle. The game gives each of them a colour. */\n.information-sheet-bimeter-fill {\n  background: var(--bcgo-violet) !important;\n  bottom: calc(3 * var(--bcgo-u));\n  top: calc(3 * var(--bcgo-u));\n\n  &[data-sign='positive'] {\n    background: linear-gradient(90deg, var(--bcgo-violet), var(--bcgo-light)) !important;\n  }\n\n  &[data-sign='negative'] {\n    background: linear-gradient(90deg, var(--bcgo-rose), var(--bcgo-violet)) !important;\n  }\n}\n\n.information-sheet-bimeter-axis {\n  background: var(--bcgo-soft);\n  bottom: 0;\n  top: 0;\n  width: max(1px, calc(2 * var(--bcgo-u)));\n}\n\n.information-sheet-meter {\n  align-items: center;\n  display: flex;\n}\n\n.information-sheet-meter-fill {\n  background: linear-gradient(90deg, var(--bcgo-violet), var(--bcgo-teal)) !important;\n  height: calc(3 * var(--bcgo-u));\n}\n\n.information-sheet-positive {\n  color: var(--bcgo-teal);\n}\n\n.information-sheet-negative {\n  color: var(--bcgo-danger);\n}\n\n#information-sheet-screen .information-sheet-permissions {\n  align-self: start;\n  font-size: 1em;\n  gap: calc(10 * var(--bcgo-u));\n  grid-template-columns: minmax(0, 1fr);\n  justify-items: start;\n  padding: 0;\n\n  .dropdown-label {\n    font-size: calc(30 * var(--bcgo-u));\n    font-weight: 300;\n  }\n\n  .custom-select {\n    font-size: calc(24 * var(--bcgo-u));\n    max-width: 100%;\n    padding: 0.2em 0;\n  }\n}\n";

// src/look/css/room-settings.css
	var room_settings_default = "/* Changing a room: small pages in the middle of the screen. One --bcgo-u is as large as one\n   pixel of the game's picture, which is 2000 wide. */\n\n#chat-admin-screen,\n#chatroom-admin-subscreen,\n#chat-block-item-screen {\n  --gap: calc(10 * var(--bcgo-u));\n  font-size: calc(22 * var(--bcgo-u));\n\n  &,\n  .screen-header,\n  .screen-hgroup {\n    --menu-button-size: calc(54 * var(--bcgo-u));\n  }\n}\n\n:is(#chat-admin-screen, #chatroom-admin-subscreen, #chat-block-item-screen) .screen-hgroup {\n  font-size: calc(28 * var(--bcgo-u));\n  min-height: var(--menu-button-size);\n}\n\n:is(#chat-admin-screen, #chatroom-admin-subscreen, #chat-block-item-screen)\n  :is(.screen-main, .screen-aside-r) {\n  box-sizing: border-box;\n}\n\n/* Name, language and size, then what it is about, then who may do what */\n\n#chat-admin-screen .screen-main-container {\n  gap: calc(26 * var(--bcgo-u));\n  grid-template-columns: 0 minmax(0, 2.1fr) minmax(0, 1fr);\n  padding-top: calc(14 * var(--bcgo-u));\n}\n\n#chat-admin-screen-main {\n  gap: calc(6 * var(--bcgo-u));\n}\n\n.chat-admin-identity {\n  column-gap: calc(12 * var(--bcgo-u));\n  row-gap: calc(8 * var(--bcgo-u));\n}\n\n#chat-admin-screen :is(input, select, textarea) {\n  padding-inline: calc(4 * var(--bcgo-u));\n}\n\n#chat-admin-screen .element-settings-label {\n  color: var(--bcgo-muted);\n  font-size: calc(19 * var(--bcgo-u));\n}\n\n.chat-admin-description-label,\n.chat-admin-list .element-settings-label {\n  text-align: left;\n}\n\n.chat-admin-description-label {\n  margin-top: calc(6 * var(--bcgo-u));\n}\n\n.chat-admin-lists {\n  gap: calc(16 * var(--bcgo-u));\n}\n\n#chat-admin-screen .chat-admin-list textarea {\n  font-size: calc(18 * var(--bcgo-u));\n}\n\n.chat-admin-text-button .button-label {\n  line-height: calc(35 * var(--bcgo-u));\n  max-height: none;\n}\n\n#chat-block-item-list .checkbox {\n  height: calc(34 * var(--bcgo-u));\n  width: calc(34 * var(--bcgo-u));\n}\n\n.chat-admin-quickadd {\n  gap: calc(6 * var(--bcgo-u));\n}\n\n.chat-admin-quickadd .chat-admin-text-button {\n  height: calc(34 * var(--bcgo-u));\n}\n\n.chat-admin-quickadd .button-label {\n  font-size: calc(17 * var(--bcgo-u));\n  line-height: calc(30 * var(--bcgo-u));\n}\n\n.chat-admin-note {\n  color: var(--bcgo-muted);\n  font-size: calc(17 * var(--bcgo-u));\n}\n\n#chat-admin-screen-aside-r {\n  gap: calc(12 * var(--bcgo-u));\n}\n\n/* The picture of the room fades out at its edges. */\n.chat-admin-background-preview-open img {\n  border: 0;\n  mask:\n    linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent),\n    linear-gradient(transparent, #000 10%, #000 90%, transparent);\n  mask-composite: intersect;\n}\n\n#chatroom-admin-subscreen-grid {\n  border: 0;\n}\n\n.room-custom-section h2 {\n  border-bottom-color: rgb(238 241 251 / 14%);\n}\n\n.room-custom-empty {\n  color: var(--bcgo-muted);\n}\n\n.room-custom-frame {\n  background: none;\n  border: 0;\n}\n\n.room-custom-music-play[aria-pressed='true'],\n.room-custom-track-select[aria-pressed='true'],\n#chat-admin-customization.chat-admin-has-custom {\n  color: var(--bcgo-teal);\n}\n";

// src/look/css/search.css
	var search_default = "/* Looking for a room: one line to search with at the top, the categories at the left, and the\n   rooms at the right, one in each line.\n   One --bcgo-u is as large as one pixel of the game's picture, which is 2000 wide. */\n\n#chat-search-room-header,\n#chat-search-search-menu,\n#chat-search-room-grid,\n#bcgo-picker {\n  background: none;\n  border: 0;\n  box-shadow: none;\n  box-sizing: border-box;\n  color: var(--bcgo-ink);\n  font-size: calc(24 * var(--bcgo-u));\n}\n\n/* ------------------------------------------------- the line at the top. It has no part of\n   its own: these lie over each other, and only what can be pressed is there for the mouse. */\n\n#chat-search-room-header,\n#chat-search-search-menu,\n#bcgo-picker {\n  pointer-events: none;\n}\n\n#chat-search-room-header {\n  display: block;\n}\n\n.chat-search-room-header-section:not([hidden]) {\n  display: contents;\n}\n\n#chat-search-input-search,\n#chat-search-room-header .chat-search-room-button {\n  aspect-ratio: auto;\n  height: calc(46 * var(--bcgo-u));\n  pointer-events: auto;\n  position: absolute;\n  top: calc(8 * var(--bcgo-u));\n}\n\n#chat-search-input-search {\n  border: 0;\n  box-sizing: border-box;\n  left: calc(460 * var(--bcgo-u));\n  width: calc(400 * var(--bcgo-u));\n}\n\n#chat-search-input-search input {\n  box-sizing: border-box;\n  font-size: calc(24 * var(--bcgo-u));\n  padding-inline: calc(4 * var(--bcgo-u));\n  width: 100%;\n}\n\n#chat-search-room-header .chat-search-room-button {\n  width: calc(46 * var(--bcgo-u));\n\n  > .button-image {\n    height: calc(38 * var(--bcgo-u));\n    left: 50%;\n    top: 50%;\n    transform: translate(-50%, -50%);\n    width: calc(38 * var(--bcgo-u));\n  }\n}\n\n#chat-search-room-header #chat-search-clear-input-search {\n  filter: none;\n  height: 100%;\n  right: 0;\n  top: 0;\n  width: calc(40 * var(--bcgo-u));\n\n  > .button-image {\n    filter: none !important;\n    width: calc(30 * var(--bcgo-u));\n  }\n}\n\n#chat-search-room-header #chat-search-room-search-button {\n  left: calc(872 * var(--bcgo-u));\n}\n\n/* What was changed counts from the next search on. */\n#chat-search-room-header[data-bcgo-wait] #chat-search-room-search-button:not(:disabled) {\n  --light-at-rest: 1;\n\n  > .button-tooltip {\n    visibility: visible;\n  }\n}\n\n#chat-search-room-prev-page,\n#chat-search-page-count,\n#chat-search-room-next-page {\n  display: none; /* all rooms are in one list */\n}\n\n#chat-search-room-header #chat-search-room-open-search-menu {\n  right: calc(420 * var(--bcgo-u));\n\n  > .button-image {\n    content: var(--bcgo-adjustments);\n    height: calc(28 * var(--bcgo-u));\n    width: calc(28 * var(--bcgo-u));\n  }\n}\n\n#chat-search-room-open-search-menu[aria-expanded='true'] > .button-tooltip {\n  display: none; /* it would lie over what has opened */\n}\n\n#chat-search-room-header #chat-search-hide-rooms {\n  right: calc(114 * var(--bcgo-u));\n}\n\n#chat-search-room-header #chat-search-room-friend-list-button {\n  right: calc(56 * var(--bcgo-u));\n}\n\n#chat-search-room-header:has(#chat-search-hide-rooms[data-mode='FilterMode'])\n  #chat-search-room-open-search-menu {\n  display: none;\n}\n\n/* The way back, before the name of the club */\n#chat-search-room-header #chat-search-room-exit-button,\n#chat-search-room-header #chat-search-hide-rooms[data-mode='FilterMode'] {\n  left: calc(48 * var(--bcgo-u));\n  right: auto;\n\n  > .button-image {\n    content: var(--bcgo-arrow-left);\n    height: calc(32 * var(--bcgo-u));\n    width: calc(32 * var(--bcgo-u));\n  }\n\n  > .button-tooltip {\n    left: 0;\n    right: auto;\n    transform: none;\n  }\n}\n\n#chat-search-room-header\n  :is(#chat-search-hide-rooms, #chat-search-room-friend-list-button)\n  > .button-tooltip {\n  left: auto;\n  right: 0;\n  transform: none;\n}\n\n/* These say what they do. The game keeps the words for it in their hints. */\n#chat-search-room-header\n  :is(#chat-search-room-create-room-button, #chat-search-room-filter-section > *) {\n  align-items: center;\n  display: flex;\n  gap: calc(8 * var(--bcgo-u));\n  width: auto;\n\n  > .button-image {\n    flex: none;\n    height: calc(30 * var(--bcgo-u));\n    order: 1;\n    position: static;\n    transform: none;\n    width: calc(30 * var(--bcgo-u));\n  }\n\n  > .button-tooltip.button-tooltip {\n    background: none;\n    box-shadow: none;\n    color: inherit;\n    font-size: inherit;\n    padding: 0.2em 0;\n    position: static;\n    transform: none;\n    visibility: visible;\n    white-space: nowrap;\n  }\n}\n\n#chat-search-room-header #chat-search-room-create-room-button {\n  max-width: calc(236 * var(--bcgo-u));\n  right: calc(170 * var(--bcgo-u));\n\n  > .button-tooltip {\n    overflow: hidden;\n    text-overflow: ellipsis;\n  }\n}\n\n/* While hiding rooms, the choices for that are in a line of their own. */\n#chat-search-room-filter-section:not([hidden]) {\n  display: flex;\n  font-size: calc(22 * var(--bcgo-u));\n  gap: calc(40 * var(--bcgo-u));\n  left: calc(460 * var(--bcgo-u));\n  position: absolute;\n  top: calc(66 * var(--bcgo-u));\n\n  > .chat-search-room-button.chat-search-room-button {\n    position: relative;\n    top: 0;\n  }\n}\n\n/* ------------------------------------------------- what to search for */\n\n/* It has two lines: the first is always there, the second only while it is open. */\n#chat-search-search-menu {\n  align-content: start;\n  align-items: center;\n  column-gap: calc(28 * var(--bcgo-u));\n  display: flex !important;\n  flex-flow: row wrap;\n  padding-top: calc(8 * var(--bcgo-u));\n  row-gap: calc(12 * var(--bcgo-u));\n\n  &::before {\n    content: '';\n    flex: 0 0 calc(446 * var(--bcgo-u)); /* here is the field to search in */\n    order: -2;\n  }\n\n  &::after {\n    content: '';\n    flex: 0 0 100%;\n    order: 1;\n  }\n\n  > * {\n    pointer-events: auto;\n  }\n}\n\n#chat-search-room-header:has(#chat-search-room-filter-section:not([hidden]))\n  ~ #chat-search-search-menu {\n  display: none !important;\n}\n\n.chat-search-search-menu-grid-item.chat-search-search-menu-grid-item {\n  align-items: center;\n  display: flex;\n  gap: calc(10 * var(--bcgo-u));\n  height: calc(46 * var(--bcgo-u));\n  justify-content: flex-start;\n  margin: 0;\n  min-width: 0;\n  order: 2;\n  width: auto;\n}\n\n#chat-search-search-menu[hidden]\n  > :not(\n    #chat-search-search-menu-room-language,\n    #chat-search-search-menu-full-rooms,\n    #chat-search-search-menu-locked-rooms\n  ) {\n  display: none;\n}\n\n#chat-search-search-menu\n  > :is(\n    #chat-search-search-menu-room-language,\n    #chat-search-search-menu-full-rooms,\n    #chat-search-search-menu-locked-rooms\n  ) {\n  order: 0;\n}\n\n#chat-search-search-menu > #chat-search-search-menu-room-language {\n  order: -1;\n}\n\n#chat-search-search-menu-room-language > .element-settings-label {\n  display: none; /* the list itself says it */\n}\n\n#chat-search-search-menu .element-settings-label {\n  color: var(--bcgo-muted);\n  font-size: calc(21 * var(--bcgo-u));\n  margin: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n/* A switch is a word with a tick after it. */\n#chat-search-search-menu > [data-checkbox] {\n  max-width: calc(280 * var(--bcgo-u));\n  position: relative;\n\n  .element-settings-label {\n    color: var(--bcgo-soft);\n    cursor: pointer;\n    font-size: calc(24 * var(--bcgo-u));\n  }\n\n  /* The game's own words, in other languages, can be long. */\n  .element-settings-label:not([data-bcgo-word]) {\n    font-size: calc(21 * var(--bcgo-u));\n    max-width: calc(140 * var(--bcgo-u));\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n  }\n\n  .element-settings-label[data-bcgo-word] {\n    font-size: 0;\n\n    &::after {\n      content: attr(data-bcgo-word);\n      font-size: calc(24 * var(--bcgo-u));\n    }\n  }\n\n  &:has(:checked) .element-settings-label {\n    color: var(--bcgo-ink);\n  }\n\n  &:hover .element-settings-label {\n    color: var(--bcgo-pale);\n  }\n}\n\n#chat-search-search-menu .checkbox {\n  flex: none;\n  height: calc(30 * var(--bcgo-u));\n  width: calc(30 * var(--bcgo-u));\n}\n\n#chat-search-search-menu .element-button-group {\n  background: none;\n  border: 0;\n  display: flex;\n  gap: calc(4 * var(--bcgo-u));\n  overflow: visible;\n}\n\n#chat-search-search-menu .element-button-group-button {\n  height: calc(42 * var(--bcgo-u));\n  width: calc(42 * var(--bcgo-u));\n}\n\n#chat-search-search-menu .element-button-group-button .button-image {\n  height: calc(34 * var(--bcgo-u));\n  left: 50%;\n  top: 50%;\n  transform: translate(-50%, -50%);\n  width: calc(34 * var(--bcgo-u));\n}\n\n#chat-search-search-menu .custom-select {\n  background: none;\n  box-sizing: border-box;\n  cursor: pointer;\n  font-size: calc(24 * var(--bcgo-u));\n  height: calc(42 * var(--bcgo-u));\n  max-width: calc(190 * var(--bcgo-u));\n  padding: 0;\n}\n\n#chat-search-search-menu-room-size-grid {\n  align-items: center;\n  column-gap: calc(8 * var(--bcgo-u));\n  display: flex;\n}\n\n#chat-search-search-menu .chat-search-room-size-input {\n  box-sizing: border-box;\n  font-size: calc(22 * var(--bcgo-u));\n  height: calc(38 * var(--bcgo-u));\n  text-align: center;\n  width: calc(56 * var(--bcgo-u));\n}\n\n.chat-search-search-menu-room-size-label,\n#chat-search-search-menu-search-button {\n  display: none; /* first the smallest, then the largest; and the glass at the top searches */\n}\n\n/* ------------------------------------------------- the categories */\n\n#bcgo-picker {\n  h2 {\n    font-size: calc(34 * var(--bcgo-u));\n    font-weight: 300;\n    left: calc(112 * var(--bcgo-u));\n    line-height: calc(46 * var(--bcgo-u));\n    margin: 0;\n    max-width: calc(320 * var(--bcgo-u));\n    overflow: hidden;\n    position: absolute;\n    text-overflow: ellipsis;\n    top: calc(44 * var(--bcgo-u));\n    white-space: nowrap;\n  }\n\n  nav {\n    align-items: flex-start;\n    bottom: calc(28 * var(--bcgo-u));\n    box-sizing: border-box;\n    display: flex;\n    flex-direction: column;\n    font-size: calc(26 * var(--bcgo-u));\n    left: 0;\n    overflow: hidden auto;\n    padding-left: calc(60 * var(--bcgo-u));\n    pointer-events: auto;\n    position: absolute;\n    scrollbar-color: rgb(167 139 250 / 40%) transparent;\n    scrollbar-width: thin;\n    top: calc(146 * var(--bcgo-u));\n    width: calc(412 * var(--bcgo-u));\n  }\n\n  .bcgo-line {\n    align-items: center;\n    display: flex;\n    flex: none;\n    gap: calc(14 * var(--bcgo-u));\n    height: calc(46 * var(--bcgo-u));\n    max-width: 100%;\n  }\n\n  .bcgo-line > .bcgo-word:first-child {\n    display: block;\n    line-height: 1.4;\n    max-width: calc(250 * var(--bcgo-u));\n  }\n\n  form {\n    align-items: baseline;\n    display: flex;\n    gap: calc(28 * var(--bcgo-u));\n    left: calc(460 * var(--bcgo-u));\n    pointer-events: auto;\n    position: absolute;\n    right: calc(60 * var(--bcgo-u));\n    top: calc(108 * var(--bcgo-u));\n  }\n\n  form[hidden] {\n    display: none;\n  }\n\n  label {\n    align-items: baseline;\n    color: var(--bcgo-soft);\n    display: flex;\n    gap: calc(12 * var(--bcgo-u));\n  }\n\n  input {\n    font: inherit;\n    padding: calc(4 * var(--bcgo-u)) 0;\n    width: calc(230 * var(--bcgo-u));\n  }\n\n  .bcgo-words,\n  .bcgo-words input {\n    flex: 1;\n    min-width: 0;\n  }\n\n  output {\n    color: var(--bcgo-teal);\n    white-space: nowrap;\n  }\n}\n\n.bcgo-number {\n  color: var(--bcgo-soft);\n  font-size: calc(22 * var(--bcgo-u));\n  font-variant-numeric: tabular-nums;\n  font-weight: 400;\n}\n\n#bcgo-picker .bcgo-new,\n#bcgo-picker .bcgo-usual {\n  color: var(--bcgo-soft);\n  flex: none;\n  height: calc(46 * var(--bcgo-u));\n}\n\n#bcgo-picker .bcgo-new {\n  margin-top: calc(12 * var(--bcgo-u));\n}\n\n#bcgo-picker .bcgo-usual {\n  color: var(--bcgo-muted);\n  font-size: calc(22 * var(--bcgo-u));\n}\n\n.bcgo-new::after,\n.bcgo-pencil::after,\n.bcgo-close::after {\n  background: var(--bcgo-plus) center / contain no-repeat;\n  content: '';\n  flex: none;\n  height: 0.85em;\n  width: 0.85em;\n}\n\n.bcgo-pencil::after {\n  background-image: var(--bcgo-pencil);\n}\n\n.bcgo-close::after {\n  background-image: var(--bcgo-x);\n  height: 1em;\n  width: 1em;\n}\n\n@media (hover: hover) {\n  .bcgo-line:not(:hover) > .bcgo-pencil:not(:focus-visible) {\n    opacity: 0;\n  }\n}\n\n/* ------------------------------------------------- the rooms */\n\n#chat-search-room-grid {\n  border-top: 0 solid transparent;\n  display: block;\n  mask: linear-gradient(#000 calc(100% - 50 * var(--bcgo-u)), transparent);\n  overflow: hidden auto;\n  padding: 0 calc(16 * var(--bcgo-u)) calc(50 * var(--bcgo-u));\n  scrollbar-color: rgb(167 139 250 / 50%) transparent;\n  scrollbar-width: thin;\n}\n\n/* A second line above them moves the rooms down. */\n#chat-search-search-menu:not([hidden]) ~ #chat-search-room-grid,\n#chat-search-room-header:has(#chat-search-room-filter-section:not([hidden]))\n  ~ #chat-search-room-grid,\n#bcgo-picker.bcgo-editing ~ #chat-search-room-grid {\n  border-top-width: calc(26 * var(--bcgo-u));\n}\n\n.bcgo-rooms h3 {\n  align-items: center;\n  background: linear-gradient(90deg, rgb(201 187 255 / 40%), transparent 60%) 0 100% / 100% 1px\n    no-repeat;\n  display: flex;\n  font-size: calc(26 * var(--bcgo-u));\n  font-weight: 600;\n  gap: calc(14 * var(--bcgo-u));\n  height: calc(46 * var(--bcgo-u));\n  margin: calc(18 * var(--bcgo-u)) calc(24 * var(--bcgo-u)) calc(6 * var(--bcgo-u));\n}\n\n.bcgo-rooms:first-child h3 {\n  margin-top: 0;\n}\n\n.bcgo-fold.bcgo-fold {\n  color: var(--bcgo-pale);\n\n  &::after {\n    background: var(--bcgo-chevron-down) center / contain no-repeat;\n    content: '';\n    height: 0.8em;\n    transition: rotate 0.15s;\n    width: 0.8em;\n  }\n\n  &[aria-expanded='false']::after {\n    rotate: -90deg;\n  }\n\n  &:disabled::after {\n    content: none;\n  }\n}\n\n.bcgo-none {\n  color: var(--bcgo-soft);\n  margin: calc(20 * var(--bcgo-u)) calc(24 * var(--bcgo-u));\n}\n\n.chat-search-room {\n  align-items: center;\n  column-gap: calc(18 * var(--bcgo-u));\n  contain-intrinsic-height: auto calc(42 * var(--bcgo-u));\n  content-visibility: auto;\n  grid-template-columns:\n    calc(24 * var(--bcgo-u)) minmax(0, calc(400 * var(--bcgo-u))) calc(84 * var(--bcgo-u))\n    minmax(0, 1fr) calc(170 * var(--bcgo-u)) calc(84 * var(--bcgo-u)) calc(40 * var(--bcgo-u));\n  grid-template-rows: calc(42 * var(--bcgo-u));\n  grid-auto-rows: 0;\n  overflow: hidden;\n}\n\n/* The whole line can be pressed. */\n.chat-search-room-join-button {\n  --light: var(--bcgo-glow-row);\n  --reach-x: 0px;\n  --reach-y: 0px;\n  align-self: stretch;\n  grid-area: 1 / 1 / 2 / -1;\n}\n\n/* The game writes a dash between the name and the host, which has no part of its own. */\n.chat-search-room-title.chat-search-room-title {\n  display: contents;\n  font-size: 0 !important;\n\n  > span {\n    grid-row: 1;\n    overflow: hidden;\n    pointer-events: none;\n    text-align: left;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n  }\n\n  > .chat-search-room-members {\n    text-align: right;\n  }\n}\n\n.chat-search-room-name {\n  font-size: calc(24 * var(--bcgo-u));\n  font-weight: 500;\n  grid-column: 2;\n}\n\n.chat-search-room-creator {\n  color: var(--bcgo-soft);\n  font-size: calc(22 * var(--bcgo-u));\n  grid-column: 5;\n}\n\n.chat-search-room-members {\n  color: var(--bcgo-soft);\n  font-size: calc(22 * var(--bcgo-u));\n  font-variant-numeric: tabular-nums;\n  grid-column: 6;\n}\n\n.chat-search-room-description.chat-search-room-description {\n  color: var(--bcgo-soft);\n  font-size: calc(22 * var(--bcgo-u));\n  grid-area: 1 / 4;\n  height: auto;\n  line-height: 1.4;\n  margin: 0;\n  text-align: left;\n  transform: none;\n  width: auto;\n}\n\n.chat-search-room-icons.chat-search-room-icons {\n  flex-direction: row;\n  gap: calc(4 * var(--bcgo-u));\n  grid-area: 1 / 3;\n  margin: 0;\n  width: auto;\n}\n\n.chat-search-room-icon {\n  flex: none;\n  height: calc(32 * var(--bcgo-u));\n  margin: 0;\n  opacity: 0.7;\n  width: calc(24 * var(--bcgo-u));\n}\n\n.chat-search-room-page-button.chat-search-room-page-button {\n  aspect-ratio: 1;\n  background: none;\n  grid-area: 1 / 7;\n  height: calc(38 * var(--bcgo-u));\n  margin: 0;\n  width: auto;\n\n  > .button-image {\n    height: calc(32 * var(--bcgo-u));\n    left: 50%;\n    top: 50%;\n    transform: translate(-50%, -50%);\n    width: calc(32 * var(--bcgo-u));\n  }\n\n  > .button-tooltip.button-tooltip {\n    bottom: auto;\n    left: auto;\n    right: 120%;\n    top: 50%;\n    transform: translateY(-50%);\n  }\n}\n\n@media (hover: hover) {\n  .chat-search-room:not(:hover, :focus-within) > .chat-search-room-page-button {\n    opacity: 0;\n  }\n\n  .chat-search-room:hover > .chat-search-room-title > .chat-search-room-name {\n    color: var(--bcgo-pale);\n  }\n}\n\n/* Friends, games and what is not allowed there: at the end of the description. It is always\n   there for friends, and for the others while the mouse is on the line. */\n.chat-search-room-join-button > .button-tooltip.button-tooltip {\n  background: linear-gradient(90deg, transparent, rgb(13 14 27 / 94%) 3em);\n  box-shadow: none;\n  box-sizing: border-box;\n  font-size: calc(21 * var(--bcgo-u));\n  inset: 0 calc(354 * var(--bcgo-u)) 0 auto;\n  max-width: calc(560 * var(--bcgo-u));\n  min-width: 0;\n  padding-left: 4em;\n  transform: none;\n}\n\n.chat-search-room-join-button:is([data-with-friends='true'], [data-temporary-hidden='true'])\n  > .button-tooltip {\n  visibility: visible;\n}\n\n.chat-search-room-tooltip {\n  align-items: center;\n  flex-direction: row;\n  gap: 1em;\n  height: 100%;\n  justify-content: flex-end;\n}\n\n.chat-search-room-tooltip-entry {\n  background: none;\n  border: 0;\n  box-shadow: none;\n  color: var(--bcgo-pale);\n  font-size: 1em;\n  height: auto;\n  line-height: 1.4;\n  overflow: hidden;\n  padding: 0;\n  text-overflow: ellipsis;\n  text-wrap: nowrap;\n  width: auto;\n}\n\n.chat-search-room-tooltip-friends {\n  color: var(--bcgo-teal);\n}\n\n.chat-search-room-tooltip-blocked {\n  color: var(--bcgo-danger);\n}\n\n.chat-search-room-join-button[data-with-friends='true']\n  ~ .chat-search-room-title\n  > .chat-search-room-name {\n  color: var(--bcgo-teal);\n}\n\n.chat-search-room-join-button[data-blocked='true']\n  ~ .chat-search-room-title\n  > .chat-search-room-name {\n  color: var(--bcgo-danger);\n}\n\n.chat-search-room-join-button[data-full='true']\n  ~ :is(.chat-search-room-title > span, .chat-search-room-icons, .chat-search-room-description) {\n  opacity: 0.62;\n}\n\n/* While hiding rooms, those that are hidden are crossed out. */\n.chat-search-filter-search .chat-search-room .chat-search-room-join-button {\n  background: none;\n}\n\n.chat-search-room-join-button[data-temporary-hidden='true']\n  ~ .chat-search-room-title\n  > .chat-search-room-name {\n  color: var(--bcgo-danger);\n  text-decoration: line-through;\n}\n\n/* ------------------------------------------------- more about one room, and questions */\n\n#chat-search-room-page-exit {\n  height: calc(56 * var(--bcgo-u));\n  width: calc(56 * var(--bcgo-u));\n\n  > .button-image {\n    height: calc(36 * var(--bcgo-u));\n    width: calc(36 * var(--bcgo-u));\n  }\n}\n\n#chat-search-room-page-dialog::backdrop,\n#chat-search-filter-help-screen::backdrop {\n  background: rgb(9 11 20 / 84%);\n}\n\n#chat-search-room-page,\n#chat-search-filter-unhide-confirm,\n#chat-search-filter-help-screen {\n  background: rgb(9 11 20 / 96%) !important;\n  border: 0;\n  border-radius: 0;\n  box-shadow: 0 0 calc(120 * var(--bcgo-u)) calc(110 * var(--bcgo-u)) rgb(9 11 20 / 96%);\n  box-sizing: border-box;\n  color: var(--bcgo-ink);\n  font-size: calc(24 * var(--bcgo-u));\n  padding: calc(24 * var(--bcgo-u));\n}\n\n.chat-search-room-page-title {\n  font-size: calc(44 * var(--bcgo-u));\n  font-weight: 300;\n  padding-right: 2em;\n}\n\n.chat-search-room-page-creator {\n  color: var(--bcgo-soft);\n  font-size: 1em;\n}\n\n.chat-search-room-page-description {\n  background: none;\n  font-size: 1em;\n  line-height: 1.45;\n  padding-inline: 0;\n}\n\n.chat-search-room-page-member-count {\n  background: none;\n  border: 0;\n  color: var(--bcgo-soft);\n}\n\n.chat-search-room-page-footer {\n  gap: 1.6em;\n  padding: calc(24 * var(--bcgo-u));\n}\n\n.chat-search-room-page-tags {\n  gap: 1em;\n}\n\n.chat-search-room-page-tag.chat-search-room-page-tag:disabled {\n  color: var(--bcgo-soft);\n  padding-inline: 0;\n}\n\n.chat-search-room-page-tag-block.chat-search-room-page-tag-block:disabled,\n.chat-search-room-page-tag-block .button-tooltip {\n  color: var(--bcgo-danger);\n}\n\n.chat-search-room-page-tag-game.chat-search-room-page-tag-game:disabled,\n.chat-search-room-page-tag-game .button-tooltip {\n  color: var(--bcgo-pale);\n}\n\n.chat-search-room-page-tag-friends.chat-search-room-page-tag-friends:disabled,\n.chat-search-room-page-tag-friends .button-tooltip {\n  color: var(--bcgo-teal);\n}\n\n.chat-search-room-page-tag .button-tooltip {\n  background: rgb(9 11 20 / 93%);\n}\n\n#chat-search-filter-unhide-confirm button {\n  background: none;\n  border: 0;\n  color: var(--bcgo-ink);\n  font-size: 1em;\n  font-weight: 400;\n\n  &:hover {\n    background: var(--bcgo-glow);\n    color: var(--bcgo-pale);\n  }\n}\n\n#chat-search-filter-unhide-confirm #chat-search-filter-unhide-confirm-confirm {\n  color: var(--bcgo-danger);\n}\n";

// src/look/page.js
	const sheets = [
		controls_default,
		chat_default,
		dialogs_default,
		pages_default,
		profile_default,
		search_default,
		room_settings_default
	];
	const CLASS = "bcgo-look";
	const ID$1 = "bcgo-look-sheet";
	const colours = {
		ink: INK,
		muted: MUTED,
		violet: VIOLET,
		light: LIGHT_VIOLET,
		pale: PALE_VIOLET,
		teal: TEAL,
		line: LINE,
		soft: SOFT,
		seat: SEAT,
		hint: HINT,
		...SIGNALS
	};
	/** Icons that the stylesheet itself needs. */
	const ICONS = {
		"arrow-back-up": PALE_VIOLET,
		adjustments: SOFT,
		"arrow-left": SOFT,
		"chevron-down": MUTED,
		"chevron-left": MUTED,
		"chevron-right": MUTED,
		ear: PALE_VIOLET,
		pencil: MUTED,
		plus: SOFT,
		send: PALE_VIOLET,
		user: TEAL,
		x: PALE_VIOLET
	};
	/** The game's pictures by address, each replaced by ours or turned from black to light. */
	function iconRules() {
		const rules = [...ICON_OF].map(([address, name]) => {
			return `img[src$="${address}"] { content: ${iconAddress(name, SIGNALS[tintOf(name)] ?? "#EEF1FB", 6)}; filter: none !important; }`;
		});
		const own = OWN_LINES.map((name) => `img[src$="Icons/${name}.png"]`).join(", ");
		return `${rules.join("\n")}\n:is(${own}) { filter: invert(1) hue-rotate(180deg); }`;
	}
	let style = null;
	function makeSheet() {
		const names = [
			"--bcgo-u: min(0.1dvh, 0.05dvw);",
			...Object.entries(colours).map(([name, color]) => `--bcgo-${name}: ${color};`),
			`--bcgo-tick: ${iconAddress("check", TEAL)};`,
			...Object.entries(ICONS).map(([name, color]) => `--bcgo-${name}: ${iconAddress(name, color)};`)
		];
		style = document.createElement("style");
		style.id = ID$1;
		style.textContent = `:root.${CLASS} {\n${names.join("\n")}\n${iconRules()}\n${sheets.join("\n")}\n}`;
	}
	/** What the stylesheet cannot know: letters, who is here, and what the input box is for. */
	function tellPage({ letters, people, isWhispering }) {
		const { classList, dataset, style: ownStyle } = document.documentElement;
		if (!classList.contains(CLASS)) return;
		for (const [name, value] of [["--bcgo-letters", letters], ["--bcgo-people", `"${people}"`]]) if (ownStyle.getPropertyValue(name) !== value) ownStyle.setProperty(name, value);
		if (isWhispering !== "bcgoWhisper" in dataset) {
			if (isWhispering) dataset.bcgoWhisper = "";
			else delete dataset.bcgoWhisper;
		}
	}
	function dressPage(on) {
		if (on && !style) makeSheet();
		if (on) document.head.append(style);
		else style?.remove();
		const root = document.documentElement;
		root.classList.toggle(CLASS, on);
		if (on) return;
		for (const name of ["--bcgo-letters", "--bcgo-people"]) root.style.removeProperty(name);
		delete root.dataset.bcgoWhisper;
	}

// src/look/soft.js
	const lights = /* @__PURE__ */ new Map();
	/** Light that is strongest in the middle, drawn once for each colour. */
	function lightOf(color) {
		let light = lights.get(color);
		if (light) return light;
		const { r, g, b, a } = rgba(color);
		const at = (part) => `rgba(${r},${g},${b},${a * part})`;
		light = Object.assign(document.createElement("canvas"), {
			width: 128,
			height: 128
		});
		const ctx = light.getContext("2d");
		const shine = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
		shine.addColorStop(0, at(1));
		shine.addColorStop(.55, at(.45));
		shine.addColorStop(.8, at(.12));
		shine.addColorStop(1, at(0));
		ctx.fillStyle = shine;
		ctx.fillRect(0, 0, 128, 128);
		if (lights.size > 200) lights.clear();
		lights.set(color, light);
		return light;
	}
	/** Soft light behind something. It reaches as far as the box, and is nothing at its edge. */
	function drawLight(ctx, x, y, w, h, color = GLOW, strength = 1) {
		if (strength <= 0) return;
		const before = ctx.globalAlpha;
		ctx.globalAlpha = before * strength;
		ctx.drawImage(lightOf(color), x, y, w, h);
		ctx.globalAlpha = before;
	}
	const SMALLER = 4;
	const shades = /* @__PURE__ */ new Map();
	/**
	* A patch of one colour that fades out towards all its edges.
	* @param {number} reach how far the fading goes
	*/
	function shadeOf(w, h, color, reach) {
		const key = `${w}|${h}|${reach}|${color}`;
		let shade = shades.get(key);
		if (shade) return shade;
		const [wide, high] = [Math.max(2, Math.ceil(w / SMALLER)), Math.max(2, Math.ceil(h / SMALLER))];
		shade = Object.assign(document.createElement("canvas"), {
			width: wide,
			height: high
		});
		const ctx = shade.getContext("2d");
		const image = ctx.createImageData(wide, high);
		const { r, g, b, a } = rgba(color);
		const inside = Math.min(reach, w / 2, h / 2);
		for (let i = 0; i < high; i++) for (let j = 0; j < wide; j++) {
			const dx = Math.max(0, inside - Math.min(j + .5, wide - j - .5) * SMALLER) / inside;
			const dy = Math.max(0, inside - Math.min(i + .5, high - i - .5) * SMALLER) / inside;
			const left = Math.max(0, 1 - Math.hypot(dx, dy));
			const at = (i * wide + j) * 4;
			image.data[at] = r;
			image.data[at + 1] = g;
			image.data[at + 2] = b;
			image.data[at + 3] = 255 * a * left * left * (3 - 2 * left);
		}
		ctx.putImageData(image, 0, 0);
		if (shades.size > 400) shades.clear();
		shades.set(key, shade);
		return shade;
	}
	function drawShade(ctx, x, y, w, h, color, reach = 26) {
		const wide = Math.ceil(w / 16) * 16;
		const high = Math.ceil(h / 8) * 8;
		ctx.drawImage(shadeOf(wide, high, color, reach), x - (wide - w) / 2, y - (high - h) / 2, wide, high);
	}
	/**
	* Darkness from one side of a part of the picture, which is gone where the free part begins.
	* @param {number} from where it begins to be dark
	* @param {number} to where it is as dark as it gets
	* @param {boolean} [isDown] whether it goes up and down instead of left and right
	*/
	function drawFall(ctx, [x, y, w, h], from, to, strength, isDown = false) {
		const ends = isDown ? [
			0,
			from,
			0,
			to
		] : [
			from,
			0,
			to,
			0
		];
		const fall = ctx.createLinearGradient(...ends);
		for (let i = 0; i <= 8; i++) {
			const t = i / 8;
			fall.addColorStop(t, `rgba(9,11,20,${strength * t * t * (3 - 2 * t)})`);
		}
		ctx.fillStyle = fall;
		ctx.fillRect(x, y, w, h);
	}
	/** A thin line that fades out: to the right, or to both sides. */
	function drawLine$1(ctx, x, y, w, color, { both = false, high = 1.5 } = {}) {
		const { r, g, b, a } = rgba(color);
		const line = ctx.createLinearGradient(x, 0, x + w, 0);
		const clear = `rgba(${r},${g},${b},0)`;
		if (both) {
			line.addColorStop(0, clear);
			line.addColorStop(.5, color);
		} else line.addColorStop(0, color);
		line.addColorStop(1, clear);
		ctx.fillStyle = a ? line : clear;
		ctx.fillRect(x, y - high / 2, w, high);
	}
	const IN = 110;
	const OUT = 200;
	const warm = /* @__PURE__ */ new Map();
	/**
	* How bright the light at a place is now, from 0 to 1: it comes and goes softly.
	* @param {string} key says which place it is
	*/
	function warmth(key, isHere) {
		const was = warm.get(key);
		if (!isHere && !was) return 0;
		const now = performance.now();
		const since = was && now - was.time < 250 ? now - was.time : 0;
		const before = was && now - was.time < 250 ? was.value : 0;
		const value = Math.min(1, Math.max(0, before + (isHere ? since / IN : -since / OUT)));
		if (!isHere && value === 0) warm.delete(key);
		else warm.set(key, {
			value,
			time: now
		});
		return value;
	}

// src/look/surfaces.js
	let surfaces = [];
	const clearSurfaces = () => {
		surfaces = [];
	};
	/** Something dark, or something light on top of it, was drawn here. */
	function addSurface(x, y, w, h, dark = true) {
		surfaces.push({
			x,
			y,
			w,
			h,
			dark
		});
	}
	/** Whether the topmost thing at this place is dark, as far as we know. */
	function isOnDark(x, y) {
		for (let i = surfaces.length - 1; i >= 0; i--) {
			const s = surfaces[i];
			if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return s.dark;
		}
		return false;
	}

// src/look/parts.js
	function shape(ctx, x, y, w, h, radius) {
		ctx.beginPath();
		ctx.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(radius, w / 2, h / 2)));
	}
	/** A colour that can be chosen: the only thing that still has an edge, so that it is seen. */
	function drawSwatch(ctx, x, y, w, h, color, edge, line) {
		const radius = 10;
		shape(ctx, x + 2, y + 2, w - 4, h - 4, radius);
		ctx.fillStyle = color;
		ctx.fill();
		shape(ctx, x + 2, y + 2, w - 4, h - 4, radius);
		ctx.lineWidth = line;
		ctx.strokeStyle = edge;
		ctx.stroke();
	}
	const sizes = /* @__PURE__ */ new Map();
	/** Forget how wide every text is, because the letters have changed. */
	const forgetSizes = () => sizes.clear();
	/** The largest letters, up to a limit, with which a text fits, and how wide it is then. */
	function fitText(ctx, text, width, limit, weight = 400) {
		const key = `${weight}|${limit}|${Math.round(width)}|${text}`;
		let found = sizes.get(key);
		if (found) return found;
		ctx.font = `${weight} ${CommonGetFont(limit)}`;
		const wide = ctx.measureText(text).width;
		const size = Math.max(10, Math.min(limit, Math.floor(limit * width / wide)));
		found = {
			size,
			wide: Math.min(width, wide * size / limit)
		};
		if (sizes.size > 3e3) sizes.clear();
		sizes.set(key, found);
		return found;
	}
	/** One line of text that becomes smaller when it is too long. Tells how wide it is. */
	function drawLabel(ctx, text, x, y, width, { color = INK, limit = 28, align = "center", weight = 400 }) {
		const { size, wide } = fitText(ctx, text, width, limit, weight);
		ctx.font = `${weight} ${CommonGetFont(size)}`;
		ctx.textAlign = align;
		ctx.textBaseline = "middle";
		ctx.fillStyle = color;
		ctx.fillText(text, x, y + 1, width);
		return wide;
	}
	/** The largest size at which a picture fits in a box, with its place in the middle of it. */
	function fitted(picture, x, y, w, h) {
		const scale = Math.min(w / picture.width, h / picture.height);
		const width = picture.width * scale;
		const height = picture.height * scale;
		return [
			x + (w - width) / 2,
			y + (h - height) / 2,
			width,
			height
		];
	}
	/** The grey light behind pictures of clothes and things, which can be of any colour. */
	const drawPlate = (ctx, x, y, w, h, color = "#9AA2B8") => drawShade(ctx, x - 4, y - 4, w + 8, h + 8, color, 22);
	/** The picture on a button: one of our icons, the game's own in light, or as it is. */
	function drawPicture(ctx, address, x, y, w, h, color) {
		const name = iconFor(address);
		if (name) {
			const size = Math.min(w, h, 100) * (name === "pray" ? .62 : .52);
			drawIcon(ctx, name, x + w / 2, y + h / 2, size, color ?? colorOf(name));
			return;
		}
		const picture = DrawGetImage(address);
		if (!picture?.width) return;
		const isThing = String(address).includes("Assets/");
		if (isThing) drawPlate(ctx, x + 5, y + 5, w - 10, h - 10);
		const inset = Math.min(w, h) * (isThing ? .08 : .14);
		const place = fitted(picture, x + inset, y + inset, w - 2 * inset, h - 2 * inset);
		ctx.imageSmoothingQuality = "high";
		const before = ctx.globalAlpha;
		if (color === FACES.off.icon) ctx.globalAlpha = before * .45;
		ctx.drawImage(isThing ? picture : inLight(picture), ...place);
		ctx.globalAlpha = before;
	}
	const placeKey = (x, y, w) => `${Math.round(x)},${Math.round(y)},${Math.round(w)}`;
	/** Words and icons become violet while there is light behind them. */
	const inkOf = (face, warm) => warm > .45 && face !== FACES.off ? PALE_VIOLET : face.ink;
	/** The light behind a word: it reaches a little further than the word, and is gone there. */
	function lightWord(ctx, left, y, wide, size, face, warm) {
		const [reach, high] = [size * 1.3, size * 1.75];
		const place = [
			left - reach,
			y - high / 2,
			wide + 2 * reach,
			high
		];
		if (face.light) drawLight(ctx, ...place, face.light);
		drawLight(ctx, ...place, void 0, warm);
	}
	/** The light behind an icon. */
	function lightSpot(ctx, x, y, size, face, warm) {
		const place = [
			x - size / 2,
			y - size / 2,
			size,
			size
		];
		if (face.light) drawLight(ctx, ...place, face.light);
		drawLight(ctx, ...place, void 0, warm);
	}
	/**
	* A button with a text, a picture, or both.
	* @param {{ label?: string, image?: string | null, face: import('./palette.js').Face,
	*   hover?: boolean, isPlain?: boolean }} what `isPlain`: without the thin line that shows
	*   that a word can be pressed
	*/
	function drawButton(ctx, x, y, w, h, { label, image, face, hover = false, isPlain }) {
		ctx.save();
		const text = label?.trim();
		const middle = y + h / 2;
		const warm = warmth(placeKey(x, y, w), hover);
		const isDark = isOnDark(x + w / 2, middle) || face === FACES.clear;
		const ink = inkOf(face, warm);
		const color = warm > .45 ? PALE_VIOLET : face.icon;
		if (image && !text) {
			const size = Math.min(w, h, 130);
			if (!isDark) drawShade(ctx, x + w / 2 - size / 2, middle - size / 2, size, size, SEAT, 34);
			lightSpot(ctx, x + w / 2, middle, size * 1.3, face, warm);
			drawPicture(ctx, image, x, y, w, h, color);
		} else if (text) {
			const limit = Math.max(17, Math.min(28, h * .46));
			const side = image ? Math.min(h, w / 3) : 0;
			const room = w - side - Math.min(24, w * .1);
			const { wide } = fitText(ctx, text, room, limit);
			const left = image ? x + side + 6 : x + (w - wide) / 2;
			const [from, all] = [image ? x : left, image ? side + 6 + wide : wide];
			if (!isDark) drawShade(ctx, from - 26, middle - limit * .95, all + 52, limit * 1.9, SEAT, 24);
			lightWord(ctx, from, middle, all, limit, face, warm);
			if (image) drawPicture(ctx, image, x, y, side, h, color ?? "#B3BCD6");
			drawLabel(ctx, text, left, middle, room, {
				color: ink,
				limit,
				align: "left"
			});
			if (!image && !isPlain && face !== FACES.off && face !== FACES.clear) drawLine$1(ctx, left - 14, middle + limit * .78, wide + 28, "rgba(238,241,251,0.42)", { both: true });
		} else if (face.light || warm) lightWord(ctx, x, middle, w, h / 2, face, warm);
		ctx.restore();
	}
	/** How much of a word is its tiny icon, and the room before that. */
	const tail = ({ icon, image, size }) => icon || image ? {
		tiny: size * .82,
		gap: size * .5
	} : {
		tiny: 0,
		gap: 0
	};
	/** How wide a word is, with its icon. */
	function wordWidth(ctx, what) {
		const { tiny, gap } = tail(what);
		return fitText(ctx, what.text, what.width - tiny - gap, what.size, what.weight).wide + gap + tiny;
	}
	/**
	* A word with a tiny icon after it, as in a list of files.
	* @param {{ text: string, icon?: string, image?: string, size: number, width: number,
	*   color?: string, face?: import('./palette.js').Face, hover?: boolean, key?: string,
	*   weight?: number, turn?: number }} what
	*/
	function drawWord(ctx, x, y, { text, icon, image, size, width, color, face = FACES.rest, hover = false, key, weight, turn = 0 }) {
		ctx.save();
		const { tiny, gap } = tail({
			icon,
			image,
			size
		});
		const warm = warmth(key ?? placeKey(x, y, width), hover);
		const wide = fitText(ctx, text, width - tiny - gap, size, weight).wide;
		const all = wide + gap + tiny;
		if (!isOnDark(x + 4, y)) drawShade(ctx, x - 26, y - size * .95, all + 52, size * 1.9, SEAT, 24);
		lightWord(ctx, x, y, all, size, face, warm);
		const ink = warm > .45 ? INK : color ?? face.ink;
		drawLabel(ctx, text, x, y, width - tiny - gap, {
			color: ink,
			limit: size,
			align: "left",
			weight
		});
		const tint = warm > .45 || face === FACES.chosen ? PALE_VIOLET : face.icon ?? "#8E98B8";
		if (tiny) {
			ctx.translate(x + wide + gap + tiny / 2, y);
			if (turn) ctx.rotate(turn);
			if (icon) drawIcon(ctx, icon, 0, 0, tiny, tint);
			else drawTinyPicture(ctx, image, tiny, tint);
		}
		ctx.restore();
	}
	/** A few lines of text on the picture, of which the last one ends at a height. */
	function drawNote(ctx, text, x, bottom, width, size) {
		ctx.save();
		ctx.font = `italic ${CommonGetFont(size)}`;
		const lines = [""];
		for (const word of text.split(/\s+/)) {
			const longer = `${lines.at(-1)} ${word}`.trim();
			if (ctx.measureText(longer).width > width && lines.at(-1)) lines.push(word);
			else lines[lines.length - 1] = longer;
		}
		const high = size * 1.4;
		const top = bottom - lines.length * high;
		const wide = Math.max(...lines.map((line) => ctx.measureText(line).width));
		if (!isOnDark(x, bottom)) drawShade(ctx, x - 40, top - 24, wide + 80, bottom - top + 48, SEAT, 44);
		ctx.textAlign = "left";
		ctx.textBaseline = "middle";
		ctx.fillStyle = INK;
		lines.forEach((line, i) => ctx.fillText(line, x, top + (i + .5) * high));
		ctx.restore();
	}
	/** The game's own drawing where we have no icon, as dim as the others. */
	function drawTinyPicture(ctx, image, size, tint) {
		const name = iconFor(image);
		if (name) return drawIcon(ctx, name, 0, 0, size, tint);
		const picture = DrawGetImage(image);
		if (!picture?.width) return;
		ctx.globalAlpha *= tint === "#8E98B8" ? .6 : 1;
		ctx.imageSmoothingQuality = "high";
		ctx.drawImage(inLight(picture), ...fitted(picture, -size * .6, -size * .6, size * 1.2, size * 1.2));
	}
	/** Something to switch on and off: a ring, and a tick in it when it is on. */
	function drawTick(ctx, x, y, w, h, { ticked, hover, off }) {
		ctx.save();
		if (off) ctx.globalAlpha *= .45;
		const size = Math.min(w, h);
		const [cx, cy] = [x + w / 2, y + h / 2];
		const warm = warmth(placeKey(x, y, w), hover);
		if (!isOnDark(cx, cy)) drawShade(ctx, x - 6, y - 6, w + 12, h + 12, SEAT, 26);
		drawLight(ctx, cx - size, cy - size, size * 2, size * 2, void 0, warm);
		ctx.beginPath();
		ctx.arc(cx, cy, size * .36, 0, 2 * Math.PI);
		ctx.lineWidth = 1.75;
		ctx.strokeStyle = warm > .45 ? PALE_VIOLET : ticked ? `${TEAL}66` : "rgba(238,241,251,0.45)";
		ctx.stroke();
		if (ticked) drawIcon(ctx, "check", cx + 1, cy - 1, size * .72, TEAL);
		ctx.restore();
		addSurface(x, y, w, h);
	}
	/** A button whose left and right part go one back and one further. */
	function drawBackNext(ctx, x, y, w, h, { label, image, face, side, under }) {
		ctx.save();
		const middle = y + h / 2;
		const limit = Math.max(17, Math.min(28, h * .46));
		const text = label?.trim();
		const wide = text ? fitText(ctx, text, w - 72, limit).wide : 0;
		if (!isOnDark(x + w / 2, middle)) drawShade(ctx, x - 8, y, w + 16, h, SEAT, 26);
		if (face.light) lightWord(ctx, x + (w - wide) / 2, middle, wide, limit, face, 0);
		const lit = {};
		for (const [part, from, width] of [
			[
				"back",
				x,
				side
			],
			[
				"middle",
				x + (w - wide) / 2,
				wide
			],
			[
				"next",
				x + w - side,
				side
			]
		]) {
			const warm = warmth(`${placeKey(x, y, w)},${part}`, under === part);
			lit[part] = warm > .45;
			if (part === "middle") lightWord(ctx, from, middle, width, limit, FACES.rest, warm);
			else {
				const spot = part === "back" ? x + 18 : x + w - 18;
				const size = Math.min(h * 1.5, 80);
				drawLight(ctx, spot - size / 2, middle - size / 2, size, size, void 0, warm);
			}
		}
		const arrow = Math.min(26, h * .5);
		const colorFor = (part) => lit[part] ? PALE_VIOLET : face.icon ?? "#B3BCD6";
		drawIcon(ctx, "chevron-left", x + 18, middle, arrow, colorFor("back"));
		drawIcon(ctx, "chevron-right", x + w - 18, middle, arrow, colorFor("next"));
		if (image) drawPicture(ctx, image, x + 30, y, h, h, face.icon);
		if (text) drawLabel(ctx, text, x + w / 2, middle, w - 72, {
			color: face.ink,
			limit
		});
		ctx.restore();
	}
	/** The hint next to a button that the mouse is on: words in soft darkness. */
	function drawHint(ctx, text, { x, y, w, h }, onTheLeft) {
		ctx.save();
		const { wide } = fitText(ctx, text, 440, 24);
		const left = onTheLeft ? x - 26 - wide : x + w + 26;
		const middle = y + h / 2;
		drawShade(ctx, left - 42, middle - 38, wide + 84, 76, HINT, 34);
		drawLabel(ctx, text, left, middle, 440, {
			limit: 24,
			align: "left"
		});
		ctx.restore();
	}
	/** Something to fill in, or a list: a line to write on. */
	function drawField(ctx, x, y, w, h) {
		ctx.save();
		if (!isOnDark(x + w / 2, y + h / 2)) drawShade(ctx, x - 14, y - 14, w + 28, h + 28, SEAT, 30);
		drawLine$1(ctx, x, y + h - 1, w, "rgba(238,241,251,0.4)");
		ctx.restore();
		addSurface(x, y, w, h);
	}
	/** A bar is a line that fills up. */
	function drawBar(ctx, x, y, w, h, value, color, rest = LINE) {
		const high = Math.max(5, Math.min(12, h * .34));
		const top = y + (h - high) / 2;
		ctx.save();
		if (!isOnDark(x + w / 2, y + h / 2)) drawShade(ctx, x - 20, y - 10, w + 40, h + 20, SEAT, 26);
		shape(ctx, x, top, w, high, high / 2);
		ctx.fillStyle = rest;
		ctx.fill();
		ctx.clip();
		if (color) ctx.fillStyle = color;
		else {
			const fill = ctx.createLinearGradient(x, 0, x + w, 0);
			fill.addColorStop(0, VIOLET);
			fill.addColorStop(1, TEAL);
			ctx.fillStyle = fill;
		}
		ctx.fillRect(x, top, w * value / 100, high);
		ctx.restore();
		addSurface(x, y, w, h);
	}
	/**
	* A picture of something with its name under it.
	* @param {() => void} [drawInside] draws the picture and the small signs on it
	*/
	function drawTile(ctx, x, y, w, h, { label, face, border, hover = false }, drawInside) {
		ctx.save();
		const text = label?.trim();
		const foot = label ? 42 : 0;
		const warm = warmth(placeKey(x, y, w), hover);
		const isChosen = border || face === FACES.chosen;
		if (!isOnDark(x + w / 2, y + h / 2)) drawShade(ctx, x - 10, y - 10, w + 20, h + 20, SEAT, 30);
		const light = isChosen ? LIGHT_VIOLET : face.light;
		if (light) drawLight(ctx, x - w * .22, y - h * .18, w * 1.44, h * 1.36, light);
		drawLight(ctx, x - w * .22, y - h * .18, w * 1.44, h * 1.36, void 0, warm);
		addSurface(x, y, w, h);
		const plate = [
			x + 7,
			y + 7,
			w - 14,
			h - 14 - foot
		];
		if (face === FACES.off) ctx.globalAlpha *= .55;
		drawPlate(ctx, ...plate, warm > .3 || isChosen ? "#B6B2DA" : void 0);
		addSurface(...plate, false);
		drawInside?.();
		if (text) drawLabel(ctx, text, x + w / 2, y + h - 22, w - 10, {
			color: isChosen || warm > .45 ? PALE_VIOLET : face.ink,
			limit: 23
		});
		ctx.restore();
	}

// src/look/places.js
/** @type {Record<string, [x: number, y: number, w: number, h: number]>} by the part's id */
	const PLACES = {
		"chat-search-room-header": [
			0,
			36,
			2e3,
			62
		],
		"chat-search-search-menu": [
			460,
			36,
			1500,
			122
		],
		"chat-search-room-grid": [
			420,
			150,
			1552,
			822
		],
		"chat-search-room-page": [
			610,
			290,
			780,
			420
		],
		"chat-search-filter-help-screen": [
			510,
			220,
			980,
			560
		],
		"chat-search-filter-unhide-confirm": [
			560,
			300,
			880,
			400
		],
		"information-sheet-screen": [
			0,
			0,
			2e3,
			1e3
		],
		"chat-admin-screen": [
			390,
			165,
			1220,
			670
		],
		"chatroom-admin-subscreen": [
			400,
			180,
			1200,
			640
		],
		"chat-block-item-screen": [
			560,
			270,
			880,
			460
		],
		"title-subscreen": [
			400,
			130,
			1200,
			740
		]
	};
	const placeOf = (id) => PLACES[id];

// src/look/plates.js
	const HEIGHT = 44;
	const ICON = 22;
	const GAP = 9;
	/** Signs that have another drawing next to a name than on a button. */
	const SIGN = {
		"Icons/Admin.png": ["crown", SIGNALS.amber],
		"Icons/RoomWhitelist.png": ["user-check", TEAL],
		"Icons/WhiteList.png": ["user-check", INK],
		"Icons/BlackList.png": ["user-x", SIGNALS.danger],
		"Icons/FriendList.png": ["users", INK],
		"Icons/Lover.png": ["heart", SIGNALS.rose],
		"Icons/Warning.png": ["alert-triangle", SIGNALS.amber],
		"Icons/FocusEnabledWarning.png": ["focus-2", SIGNALS.amber]
	};
	/** What somebody is doing, by the game's name for it. */
	const DOING = {
		Crawl: "run",
		Orgasm: "heart",
		Preference: "settings",
		Shop: "shopping-bag",
		Struggle: "link",
		Wardrobe: "hanger"
	};
	function drawSign(ctx, source, x, y) {
		const [name = iconFor(source), color = INK] = SIGN[source] ?? [];
		if (name) return drawIcon(ctx, name, x + ICON / 2, y, ICON, color);
		const picture = DrawGetImage(source);
		if (picture?.width) ctx.drawImage(inLight(picture), x, y - ICON / 2, ICON, ICON);
	}
	/** Three dots for somebody who types, or an icon for anything else. They come and go. */
	function drawStatus(ctx, source, x, y) {
		const [, kind, step] = source.match(/([A-Za-z]+)(\d)\.png$/);
		ctx.save();
		if (DOING[kind]) {
			ctx.globalAlpha *= [
				.55,
				.8,
				1
			][step] ?? 1;
			drawIcon(ctx, DOING[kind], x + 15, y, ICON, TEAL);
		} else {
			const alpha = ctx.globalAlpha;
			for (let i = 0; i < 3; i++) {
				ctx.globalAlpha = alpha * (i <= step ? 1 : .4);
				ctx.beginPath();
				ctx.arc(x + 5 + i * 11, y, 4, 0, 2 * Math.PI);
				ctx.fillStyle = TEAL;
				ctx.fill();
			}
		}
		ctx.restore();
	}
	/**
	* @param {{ place: { centre: number, zoom: number }, top: number, name?: string,
	*   color?: string, signs: string[], status?: string, whisper?: boolean }} plate
	* @returns {{ x: number, y: number, w: number, h: number } | null} where it is now
	*/
	function drawName(ctx, { place, top, name = "", color, signs, status, whisper }) {
		if (!name && !signs.length && !status && !whisper) return null;
		ctx.save();
		const parts = signs.map(() => ICON);
		if (status) parts.push(30);
		if (whisper) parts.push(ICON);
		const beside = parts.reduce((sum, width) => sum + width + GAP, 0);
		let size = 24;
		const setFont = () => {
			ctx.font = `600 ${CommonGetFont(size)}`;
		};
		setFont();
		let wide = ctx.measureText(name).width;
		const room = Math.max(110, 236 - beside);
		if (wide > room) {
			size = Math.max(15, Math.floor(size * room / wide));
			setFont();
			wide = Math.min(room, ctx.measureText(name).width);
		}
		const w = Math.max(HEIGHT, wide + beside + 34 - (name ? 0 : GAP));
		const x = Math.min(Math.max(4, place.centre - w / 2), 2e3 - w - 4);
		drawShade(ctx, x - 16, top - 6, w + 32, 56, "rgba(9,11,20,0.72)", 34);
		if (whisper) {
			drawLight(ctx, x - 20, top - 10, w + 40, 64, "rgba(139,92,246,0.7)");
			drawLine$1(ctx, x, top + HEIGHT - 5, w, LIGHT_VIOLET, {
				both: true,
				high: 2
			});
		}
		const y = top + HEIGHT / 2;
		let at = x + 17;
		if (name) {
			ctx.textAlign = "left";
			ctx.textBaseline = "middle";
			ctx.fillStyle = readable(color);
			ctx.fillText(name, at, y + 1, room);
			at += wide + GAP;
		}
		for (const sign of signs) {
			drawSign(ctx, sign, at, y);
			at += 31;
		}
		if (status) {
			drawStatus(ctx, status, at, y);
			at += 39;
		}
		if (whisper) drawIcon(ctx, "ear", at + ICON / 2, y, ICON, PALE_VIOLET);
		ctx.restore();
		return {
			x,
			y: top,
			w,
			h: HEIGHT
		};
	}

// src/game/collect.js
	let open = null;
	/**
	* Lets the game draw, and keeps what is wanted instead of showing it.
	* @param {() => unknown} draw
	* @param {(kind: string, what: object) => boolean} isWanted
	*/
	function collect(draw, isWanted) {
		const found = {
			button: [],
			text: [],
			note: [],
			image: [],
			bar: []
		};
		open = {
			found,
			isWanted
		};
		try {
			draw();
		} finally {
			open = null;
		}
		return found;
	}
	/** @returns {boolean} whether this was kept, and must not be drawn now */
	function keep(kind, what) {
		if (!open?.isWanted(kind, what)) return false;
		open.found[kind].push(what);
		return true;
	}
	/** Does something as if the mouse were somewhere else. */
	function withMouse([x, y], act) {
		const before = [MouseX, MouseY];
		[MouseX, MouseY] = [x, y];
		try {
			return act();
		} finally {
			[MouseX, MouseY] = before;
		}
	}
	const NOWHERE = [-1, -1];
	/**
	* Passes a click on to the game, from the new place of a button to its old one.
	* @param {{ from: number[], box: number[] }[]} buttons
	* @param {number[]} panel where they are, all together
	* @param {{ from: number[] }[]} all also those that cannot be seen now
	*/
	function clickMoved(buttons, panel, click, all = buttons) {
		const hit = buttons.find(({ box }) => MouseIn(...box));
		if (hit) return withMouse([hit.from[0] + hit.from[2] / 2, hit.from[1] + hit.from[3] / 2], click);
		return all.some(({ from }) => MouseIn(...from)) || MouseIn(...panel) ? withMouse(NOWHERE, click) : click();
	}

// src/look/hall-plan.js
	const LEFT$1 = 1560;
	const TOP = 40;
	/** How far a name may reach: to the edge of the picture, with some room left. */
	const WIDE = 400;
	/** The game's picture for each button, our shorter name for it, and our icon. */
	const FIRST$1 = [
		[
			"Character",
			"Profile",
			"user"
		],
		[
			"Dress",
			"Wardrobe",
			"shirt"
		],
		[
			"Chat",
			"Chat Rooms",
			"message-dots"
		],
		[
			"Shop",
			"Shop",
			"shopping-bag"
		],
		[
			"Private",
			"Private Room",
			"bed"
		],
		[
			"Introduction",
			"Introduction",
			"info-circle"
		],
		[
			"Maid",
			"Maid Quarters",
			"brush"
		],
		[
			"Management",
			"Club Management",
			"crown"
		],
		[
			"Exit",
			"Exit",
			"door-exit"
		]
	];
	const FOLDERS = {
		Games: [
			[
				"ClubCard",
				"Club Card Lounge",
				"cards"
			],
			[
				"Poker",
				"Bondage Poker",
				"cards"
			],
			[
				"Battle",
				"LARP Battles",
				"swords"
			],
			[
				"Platform",
				"Bondage Brawl",
				"run"
			],
			[
				"Random",
				"Gambling",
				"dice-5"
			],
			[
				"Arcade",
				"Arcade",
				"device-gamepad-2"
			]
		],
		Adventures: [
			[
				"Explore",
				null,
				"search"
			],
			[
				"Question",
				"Look for Trouble",
				"help-circle"
			],
			[
				"Kidnap",
				"Kidnappers League",
				"hand-stop"
			],
			[
				"Infiltration",
				"Infiltration",
				"spy"
			],
			[
				"MagicSchool",
				"Magic School",
				"wand"
			],
			[
				"MovieStudio",
				"Movie Studio",
				"movie"
			],
			[
				"College",
				"Visit the College",
				"school"
			]
		],
		Places: [
			[
				"Crafting",
				"Item Crafting",
				"hammer"
			],
			[
				"Dojo",
				"Shibari Dojo",
				"torii"
			],
			[
				"Gavel",
				"Slave Market",
				"gavel"
			],
			[
				"Horse",
				"Stable",
				"horse"
			],
			[
				"Refreshsments",
				"Cafe",
				"coffee"
			],
			[
				"Diaper",
				"The Nursery",
				"home-heart"
			],
			[
				"Camera",
				"Photographic",
				"camera"
			],
			[
				"Magic",
				"Houdini's Theater",
				"masks-theater"
			]
		],
		"Locked up": [
			[
				"Cell",
				"Timer Cell",
				"hourglass"
			],
			[
				"Cage",
				"Prison",
				"prison"
			],
			[
				"Asylum",
				"Asylum",
				"building-hospital"
			]
		]
	};
	const FOOT$1 = [[
		"Changelog",
		"What is new",
		"news"
	], [
		"ServiceBell",
		"Call a maid",
		"bell-ringing"
	]];
	/** Whatever other addons add to the main hall. */
	const OTHERS = "Addons";
	/**
	* Sorts the buttons that the game has drawn into the list.
	* @template {{ image?: string, hint?: string, label?: string }} Button
	* @param {Button[]} buttons
	* @param {boolean} isEnglish our shorter names are English only; other languages keep the game's
	*/
	function sortHall(buttons, isEnglish) {
		const left = [...buttons];
		const take = (entries) => entries.flatMap(([picture, name, icon]) => {
			const at = left.findIndex(({ image }) => image === `Icons/${picture}.png`);
			if (at < 0) return [];
			const [button] = left.splice(at, 1);
			return [{
				...button,
				icon,
				text: isEnglish && name || button.hint || button.label || ""
			}];
		});
		const first = take(FIRST$1);
		const foot = take(FOOT$1);
		const folders = Object.entries(FOLDERS).map(([name, entries]) => ({
			name,
			words: take(entries)
		}));
		const others = left.map((one) => ({
			...one,
			text: one.hint || one.label || ""
		}));
		folders.push({
			name: OTHERS,
			words: others
		});
		return {
			first,
			foot,
			folders: folders.filter(({ words }) => words.length)
		};
	}
	const ROW = {
		word: 41,
		folder: 40,
		child: 35
	};
	const SIZE = {
		word: 25,
		folder: 24,
		child: 22
	};
	const INDENT = 34;
	/** The list ends here, however much other addons add to a folder. */
	const BOTTOM = 985;
	/**
	* Where every line of the list goes, from top to bottom.
	* @param {ReturnType<typeof sortHall>} hall
	* @param {string | null} open the name of the folder that is open
	*/
	function planHall({ first, folders }, open) {
		const lines = [];
		const others = TOP + first.length * ROW.word + 35 + folders.length * ROW.folder;
		const inside = folders.find(({ name }) => name === open)?.words.length ?? 0;
		const child = Math.min(ROW.child, (BOTTOM - others) / Math.max(1, inside));
		let y = TOP;
		const add = (kind, what) => {
			const x = LEFT$1 + (kind === "child" ? INDENT : 0);
			const high = kind === "child" ? child : ROW[kind];
			const size = Math.min(SIZE[kind], high * .72);
			lines.push({
				kind,
				x,
				y,
				high,
				size,
				width: 400 - (x - LEFT$1),
				...what
			});
			y += high;
		};
		for (const word of first) add("word", word);
		const line = y + 14;
		if (first.length && folders.length) y += 27;
		/** The thin line beside the open folder. */
		let side = null;
		for (const { name, words } of folders) {
			add("folder", {
				text: name,
				isOpen: name === open
			});
			if (name !== open) continue;
			side = {
				x: 1569,
				from: y,
				to: y + words.length * child
			};
			for (const word of words) add("child", word);
			y += 8;
		}
		return {
			lines,
			line: folders.length ? line : null,
			side,
			bottom: y
		};
	}

// src/game/words.js
	const REACH = 14;
	/**
	* Draws a word, with light behind it while the mouse is on it.
	* @param {number} high how high the line is that the word stands in
	* @returns {[x: number, y: number, w: number, h: number]} where a click counts for it
	*/
	function placeWord(x, y, high, what) {
		const box = [
			x - REACH,
			y,
			wordWidth(MainCanvas, what) + 28,
			high
		];
		const hover = !what.off && !CommonIsMobile && MouseIn(...box);
		const face = what.off ? FACES.off : what.face;
		drawWord(MainCanvas, x, y + high / 2, {
			...what,
			face,
			hover
		});
		return box;
	}

// src/game/look-hall.js
	const FOOT = {
		x: 60,
		y: 928,
		high: 40,
		size: 22
	};
	const DARK = [1290, 1620];
	const hall = {
		all: [],
		buttons: [],
		folders: [],
		open: "Games",
		panel: [
			0,
			0,
			0,
			0
		]
	};
	/** All buttons, also those of other addons, the tip, and the lines at the bottom. */
	const isWanted = (kind, { from: [, y] }) => kind === "button" || kind === "note" || kind !== "image" && y > 880;
	function drawList(sorted) {
		const { lines, line, side, bottom } = planHall(sorted, hall.open);
		drawFall(MainCanvas, [
			DARK[0],
			0,
			2e3 - DARK[0],
			1e3
		], ...DARK, .9);
		addSurface(1480, 0, 520, 1e3);
		if (line) drawLine$1(MainCanvas, LEFT$1, line, 300, "rgba(238,241,251,0.3)");
		if (side) {
			MainCanvas.fillStyle = "rgba(238,241,251,0.2)";
			MainCanvas.fillRect(side.x, side.from + 2, 1.5, side.to - side.from - 4);
		}
		hall.panel = [
			LEFT$1 - 30,
			20,
			470,
			bottom
		];
		hall.folders = [];
		for (const { kind, x, y, high, text, icon, image, size, width, isOpen, off, hint, from } of lines) {
			if (kind === "folder") {
				const what = {
					text,
					icon: "chevron-down",
					size,
					width,
					color: isOpen ? void 0 : SOFT,
					turn: isOpen ? 0 : -Math.PI / 2,
					key: `folder ${text}`
				};
				hall.folders.push({
					text,
					box: placeWord(x, y, high, what)
				});
				continue;
			}
			const box = placeWord(x, y, high, {
				text,
				icon,
				image,
				size,
				width,
				off,
				key: `hall ${text}`
			});
			hall.buttons.push({
				from,
				box
			});
			if (hint?.startsWith(`${text} by `) && MouseIn(...box) && !CommonIsMobile) DrawHoverElements.push(() => DrawButtonHover(...box, hint));
		}
	}
	function drawFoot(foot, { text, bar, note }) {
		const { x, y, high, size } = FOOT;
		drawShade(MainCanvas, -260, 760, 1080, 500, "rgba(9,11,20,0.78)", 240);
		addSurface(0, 820, 700, 180);
		if (note[0]) drawNote(MainCanvas, note[0].text, x, y - 16, 560, 26);
		const line = {
			color: SOFT,
			limit: size,
			align: "left"
		};
		let at = x;
		if (text.length) at += drawLabel(MainCanvas, text[0].text, x, y + high / 2, 420, line) + 44;
		if (bar.length) drawBar(MainCanvas, at, y, 420, high, bar[0].value);
		for (const word of foot) {
			const box = placeWord(at, y, high, {
				...word,
				size,
				width: 420,
				color: SOFT
			});
			hall.buttons.push({
				from: word.from,
				box
			});
			at = box[0] + box[2] + 26;
		}
	}
	function drawHall(draw) {
		const found = collect(draw, isWanted);
		const sorted = sortHall(found.button, TranslationLanguage === "EN");
		hall.all = found.button;
		hall.buttons = [];
		drawList(sorted);
		drawFoot(sorted.foot, found);
	}
	function clickHall(click) {
		const folder = hall.folders.find(({ box }) => MouseIn(...box));
		if (!folder) return clickMoved(hall.buttons, hall.panel, click, hall.all);
		hall.open = hall.open === folder.text ? null : folder.text;
	}

// src/game/look-lobby.js
	const [LEFT, RIGHT] = [120, 1880];
	const MIDDLE = 480;
	const LARGE = 72;
	/** In the main hall the same buttons have a hint, here the game gives them none. */
	const WORDS = {
		"Icons/Character.png": ["Profile", "Profile"],
		"Icons/Dress.png": ["Appearance", "Wardrobe"]
	};
	const SIGNS$1 = {
		Female: ["gender-female", SIGNALS.rose],
		Male: ["gender-male", TEAL]
	};
	const lobby = {
		buttons: [],
		panel: [
			0,
			0,
			0,
			0
		]
	};
	const middleOf = ({ from: [, y, , h] }) => y + (h ?? 100) / 2;
	/** The line and the signs that belong to a club are at the same height as its button. */
	function readClubs(found) {
		const clubs = found.button.filter(({ label }) => label);
		const nearest = (one) => clubs.toSorted((a, b) => Math.abs(middleOf(a) - middleOf(one)) - Math.abs(middleOf(b) - middleOf(one)))[0];
		return clubs.map((club) => ({
			...club,
			about: found.text.find(({ text, from: [, y] }) => /[^-\s]/.test(text) && y > club.from[1] && y < club.from[1] + club.from[3])?.text,
			signs: found.image.filter((image) => nearest(image) === club).map(({ source }) => SIGNS$1[/(\w+)\.png$/.exec(source)?.[1]]).filter(Boolean)
		}));
	}
	/** All three names begin with the name of the game, which everybody here knows. */
	const shortName = (name) => name.replace(/^Bondage Club (?=\S)/, "");
	/** What is in brackets goes on a line of its own. */
	const inLines = (about) => about.trim().split(/ *(?=[(（])/);
	/** @param {number} faint how far the others step back while the mouse is on one of them */
	function drawClub({ box, text, about, signs, off }, faint) {
		const [x, , w] = box;
		const centre = x + w / 2;
		const hover = !faint && !off && MouseIn(...box) && !CommonIsMobile;
		const warm = warmth(`club ${text}`, hover);
		const back = warmth(`club ${text} back`, faint);
		MainCanvas.save();
		MainCanvas.globalAlpha = 1 - .55 * back;
		const { wide } = fitText(MainCanvas, text, w - 60, LARGE, 300);
		const light = [
			centre - wide / 2 - 90,
			405,
			wide + 180,
			150
		];
		drawLight(MainCanvas, ...light, void 0, warm);
		const list = off ? [["lock", MUTED]] : signs;
		list.forEach(([name, color], i) => {
			const at = centre + (i - (list.length - 1) / 2) * 44;
			drawIcon(MainCanvas, name, at, 402, 40, color);
		});
		const large = {
			color: off ? FACES.off.ink : INK,
			limit: LARGE,
			weight: 300
		};
		drawLabel(MainCanvas, text, centre, MIDDLE, w - 60, large);
		inLines(about ?? "").forEach((line, i) => {
			const small = {
				color: i || off ? MUTED : SOFT,
				limit: i ? 19 : 23,
				weight: 400
			};
			drawLabel(MainCanvas, line, centre, 546 + i * 32, w - 60, small);
		});
		MainCanvas.restore();
	}
	/** A text of the main hall, in the player's language. Nothing until it has been loaded. */
	function fromHall(name) {
		const text = TextGetInScope("Screens/Room/MainHall/Text_MainHall.csv", name);
		return text.startsWith("MISSING") ? "" : text;
	}
	const isExit = ({ image }) => image === "Icons/Exit.png";
	function drawLobby(draw) {
		const found = collect(draw, () => true);
		const clubs = readClubs(found);
		const isEnglish = TranslationLanguage === "EN";
		drawFall(MainCanvas, [
			0,
			0,
			2e3,
			440
		], 0, 440, .86, true);
		MainCanvas.fillStyle = "rgba(9,11,20,0.86)";
		MainCanvas.fillRect(0, 440, 2e3, 180);
		drawFall(MainCanvas, [
			0,
			620,
			2e3,
			380
		], 1e3, 620, .86, true);
		drawFall(MainCanvas, [
			0,
			0,
			2e3,
			160
		], 160, 0, .7, true);
		addSurface(0, 0, 2e3, 1e3);
		const wide = (RIGHT - LEFT) / Math.max(1, clubs.length);
		const three = clubs.map((club, i) => ({
			...club,
			text: shortName(club.label),
			box: [
				LEFT + i * wide,
				350,
				wide,
				260
			]
		}));
		const isOn = (club) => !club.off && MouseIn(...club.box) && !CommonIsMobile;
		const chosen = three.find(isOn);
		for (const club of three) drawClub(club, !!chosen && chosen !== club);
		lobby.buttons = [...three];
		const small = found.button.filter(({ label }) => !label);
		const exit = small.find(isExit);
		if (exit) {
			const title = isEnglish ? "Chat Rooms" : fromHall("ChatRooms");
			drawIcon(MainCanvas, "arrow-left", 76, 67, 32, SOFT);
			const [, ...rest] = placeWord(112, 44, 46, {
				text: title,
				size: 34,
				width: 700,
				weight: 300,
				key: "club back"
			});
			lobby.buttons.push({
				...exit,
				box: [
					46,
					rest[0],
					rest[1] + 52,
					rest[2]
				]
			});
		}
		let right = 1940;
		for (const one of small.filter((button) => button !== exit)) {
			const [name, english] = WORDS[one.image] ?? [];
			const text = one.hint || isEnglish && english || name && fromHall(name) || "";
			const what = {
				text,
				image: one.image,
				size: 24,
				width: 420,
				color: SOFT,
				key: `club ${text}`
			};
			const width = fitText(MainCanvas, text, 380, 24).wide + 32;
			right -= width;
			lobby.buttons.push({
				...one,
				box: placeWord(right, 44, 46, what)
			});
			right -= 44;
		}
	}
	const clickLobby = (click) => clickMoved(lobby.buttons, lobby.panel, click);

// src/game/picker.js
	const ID = "bcgo-picker";
	const CLUBS = {
		"": "Classic",
		X: "Expanded",
		M: "Men's Lounge"
	};
	/** Shorter words for what the game has a whole sentence for. English only. */
	const SHORT = {
		"full-rooms": "Full rooms",
		"locked-rooms": "Locked rooms",
		"search-description": "Search descriptions"
	};
	const picker = {
		/** @type {HTMLElement | null} */
		root: null,
		/** Every room that the game lists now, with its row. */
		rooms: [],
		/** The name of the only category that is shown: null for all, '' for everything else. */
		chosen: null,
		/** The game's labels that have our words, or a hint from us */
		labels: [],
		/** What is being written: `{ old }`, with the category that it changes, or null for a new one */
		editing: null
	};
	const categories = () => roomList.categories ?? USUAL;
	function changeCategories(list) {
		roomList.categories = isUsual(list) ? null : list;
		saveRoomList();
	}
	/** @returns {HTMLElement} */
	function make(tag, { data = {}, on = {}, ...props } = {}, ...inside) {
		const element = Object.assign(document.createElement(tag), props);
		Object.assign(element.dataset, data);
		for (const [name, act] of Object.entries(on)) element.addEventListener(name, act);
		element.append(...inside.filter((part) => part !== null));
		return element;
	}
	const word = (text, act, props = {}) => make("button", {
		type: "button",
		...props,
		className: `bcgo-word ${props.className ?? ""}`,
		textContent: text,
		on: { click: act }
	});
	/** What is known about a room: only what its row says. Blindfolded people get no more than that. */
	function readRow(row, room) {
		const text = (part) => row.querySelector(`.chat-search-room-${part}`)?.textContent ?? "";
		const [name, about, host] = [
			"name",
			"description",
			"creator"
		].map(text);
		const { withFriends, full, game } = row.querySelector(".chat-search-room-join-button").dataset;
		return {
			row,
			facts: {
				text: `${name} . ${about}`,
				friends: withFriends === "true",
				games: game === "true",
				maps: room.MapType === "Always" || room.MapType === "Hybrid",
				full: full === "true"
			},
			search: `${name}\n${about}\n${host}`.toLowerCase()
		};
	}
	/** Rooms that have what is written in the search field, before it is sent. */
	function searched() {
		const field = document.getElementById("InputSearch");
		const wanted = field?.hidden ? "" : field?.value.trim().toLowerCase() ?? "";
		const isGarbled = Player.ImmersionSettings?.ChatRoomMuffle && Player.GetBlindLevel() > 0;
		if (!wanted || isGarbled) return picker.rooms;
		return picker.rooms.filter(({ search }) => search.includes(wanted));
	}
	const number = (n) => make("span", {
		className: "bcgo-number",
		textContent: n
	});
	/** A name of a category in the column at the left. */
	function drawLine({ name, all }, chosen, own = null) {
		const isChosen = picker.chosen === chosen;
		const pick = () => {
			picker.chosen = chosen;
			fillPicker();
			ChatSearchRoomGrid.scrollTop = 0;
		};
		const change = () => edit(own);
		return make("div", { className: "bcgo-line" }, word(name, pick, {
			ariaPressed: String(isChosen),
			data: { key: `pick ${name}` }
		}), number(all.length), own && word("", change, {
			className: "bcgo-pencil",
			ariaLabel: `Change ${name}`
		}));
	}
	/** A heading with the rooms that belong under it. */
	function drawGroup({ name, rooms }) {
		const isAlone = picker.chosen !== null;
		const isShut = !isAlone && roomList.shut.includes(name);
		const fold = () => {
			const { shut } = roomList;
			roomList.shut = shut.includes(name) ? shut.filter((one) => one !== name) : [...shut, name];
			saveRoomList();
			fillPicker();
		};
		return make("section", { className: "bcgo-rooms" }, make("h3", {}, word(name, fold, {
			className: "bcgo-fold",
			ariaExpanded: String(!isShut),
			disabled: isAlone,
			data: { key: `fold ${name}` }
		}), number(rooms.length)), make("div", { hidden: isShut }, ...rooms.map(({ row }) => row)));
	}
	/** Shows the categories and the rooms as they are now. */
	function fillPicker() {
		const { root } = picker;
		if (!root || !ChatSearchRoomGrid) return;
		const key = document.activeElement?.dataset?.key;
		const list = categories();
		const rooms = searched();
		const groups = sortRooms(rooms, list);
		const others = groups.pop();
		if (picker.chosen && !list.some(({ name }) => name === picker.chosen)) picker.chosen = null;
		root.querySelector("nav").replaceChildren(drawLine({
			name: "All rooms",
			all: rooms
		}, null), ...groups.map((group, i) => drawLine(group, group.name, list[i])), drawLine(others, ""), word("New category", () => edit(null), { className: "bcgo-new" }), ...roomList.categories ? [word("The usual ones", () => bringBack(), { className: "bcgo-usual" })] : []);
		const only = picker.chosen === "" ? others : groups.find(({ name }) => name === picker.chosen);
		const shown = only ? [{
			name: only.name,
			rooms: only.all
		}] : [...groups, others];
		const at = ChatSearchRoomGrid.scrollTop;
		const parts = shown.filter((group) => group.rooms.length).map(drawGroup);
		const none = rooms.length < picker.rooms.length ? "No room in this list has these words." : "There is no room here now.";
		ChatSearchRoomGrid.replaceChildren(...parts.length ? parts : [make("p", {
			className: "bcgo-none",
			textContent: none
		})]);
		ChatSearchRoomGrid.scrollTop = at;
		if (key) document.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
	}
	function bringBack() {
		changeCategories([...USUAL]);
		picker.chosen = null;
		closeEditor();
	}
	/** Opens the line in which a category gets its name and its words. */
	function edit(old) {
		picker.editing = { old };
		const { root } = picker;
		root.classList.add("bcgo-editing");
		const form = root.querySelector("form");
		form.hidden = false;
		form.elements.name.value = old?.name ?? "";
		form.elements.words.value = old?.words ?? "";
		form.elements.words.required = !old?.kind;
		form.querySelector(".bcgo-delete").hidden = !old;
		countFitting();
		form.elements.name.focus({ preventScroll: true });
	}
	function closeEditor() {
		picker.editing = null;
		picker.root.classList.remove("bcgo-editing");
		picker.root.querySelector("form").hidden = true;
		fillPicker();
	}
	function countFitting() {
		const form = picker.root.querySelector("form");
		const words = form.elements.words.value;
		const { kind } = picker.editing.old ?? {};
		const fits = matcher({
			kind,
			words
		});
		const n = picker.rooms.filter(({ facts }) => fits(facts)).length;
		form.querySelector("output").textContent = words.trim() || kind ? `${n} ${n === 1 ? "room fits" : "rooms fit"}` : "";
	}
	function keepCategory(event) {
		event.preventDefault();
		const { old } = picker.editing;
		const { name, words } = event.target.elements;
		const written = {
			...old,
			name: name.value.trim(),
			words: words.value.trim()
		};
		if (!written.name || !(written.words || written.kind)) return;
		const rest = categories().filter((one) => one === old || one.name !== written.name);
		changeCategories(old ? rest.map((one) => one === old ? written : one) : [written, ...rest]);
		if (!old || picker.chosen === old.name) picker.chosen = written.name;
		closeEditor();
	}
	function deleteCategory() {
		const { old } = picker.editing;
		changeCategories(categories().filter((one) => one !== old));
		if (picker.chosen === old.name) picker.chosen = null;
		closeEditor();
	}
	/** The line for a new category, or for one that is changed. */
	function makeEditor() {
		const field = (name, label, maxLength, placeholder) => make("label", { className: `bcgo-${name}` }, `${label} `, make("input", {
			name,
			maxLength,
			placeholder,
			autocomplete: "off",
			required: true
		}));
		return make("form", {
			hidden: true,
			on: {
				submit: keepCategory,
				input: countFitting
			}
		}, field("name", "Name", 40, "Tea parties"), field("words", "Words", 400, "tea, cake, cookies"), make("output"), make("button", {
			type: "submit",
			className: "bcgo-word bcgo-save",
			textContent: "Save"
		}), word("Delete", deleteCategory, { className: "bcgo-delete" }), word("", closeEditor, {
			className: "bcgo-close",
			ariaLabel: "Close"
		}));
	}
	/** The game must not take what is typed here for its own keys. */
	function guardKeys(event) {
		event.stopPropagation();
		if (event.key === "Escape" && picker.editing) closeEditor();
	}
	/** Something about the search was changed, which counts from the next search on. */
	const waitForSearch = () => ChatSearchRoomHeader.dataset.bcgoWait = "";
	function makePicker() {
		const space = ChatSearchGetSpace();
		const isEnglish = TranslationLanguage === "EN";
		picker.root = make("div", {
			id: ID,
			on: { keydown: guardKeys }
		}, make("h2", { textContent: isEnglish && CLUBS[space] || ChatSearchGetSpaceName(space) }), make("nav", { ariaLabel: "Categories" }), makeEditor());
		ChatSearchRoomGrid.before(picker.root);
		document.getElementById("InputSearch")?.addEventListener("input", fillPicker);
		ChatSearchSearchMenu.addEventListener("change", waitForSearch);
		ChatSearchSearchMenu.addEventListener("click", noteChoice);
		for (const [part, text] of Object.entries(SHORT)) {
			const label = document.querySelector(`#chat-search-search-menu-${part} label`);
			if (!label) continue;
			if (isEnglish) label.dataset.bcgoWord = text;
			else label.title = label.textContent.trim();
			picker.labels.push(label);
		}
	}
	const noteChoice = ({ target }) => target.closest("[role=\"radio\"]") && waitForSearch();
	/** Puts our parts of the screen where they belong, also after the window changed its size. */
	function placePicker() {
		if (!ChatSearchRoomGrid || !ChatSearchRoomHeader || !ChatSearchSearchMenu) return;
		if (!picker.root?.isConnected) makePicker();
		ElementPositionFixed(picker.root, 0, 0, 2e3, 1e3);
	}
	/** Leaves nothing behind: the screen is closed, or the new look was switched off. */
	function dropPicker() {
		picker.root?.remove();
		Object.assign(picker, {
			root: null,
			rooms: [],
			editing: null
		});
		document.getElementById("InputSearch")?.removeEventListener("input", fillPicker);
		ChatSearchSearchMenu?.removeEventListener("change", waitForSearch);
		ChatSearchSearchMenu?.removeEventListener("click", noteChoice);
		if (ChatSearchRoomHeader) delete ChatSearchRoomHeader.dataset.bcgoWait;
		for (const label of picker.labels.splice(0)) {
			delete label.dataset.bcgoWord;
			label.removeAttribute("title");
		}
	}
	/** Has the game make the rows for all rooms at once, and puts them in their categories. */
	function listRooms(makeRows) {
		const rooms = ChatSearchGetRooms();
		const at = ChatSearchRoomGrid?.scrollTop ?? 0;
		makeRows(rooms);
		if (!ChatSearchRoomGrid || !picker.root) return;
		const rows = ChatSearchRoomGrid.querySelectorAll(".chat-search-room");
		picker.rooms = [...rows].map((row, i) => readRow(row, rooms[i]));
		fillPicker();
		ChatSearchRoomGrid.scrollTop = at;
	}
	/** The rooms that the server found are here. */
	function noteAnswer() {
		if (ChatSearchRoomHeader) delete ChatSearchRoomHeader.dataset.bcgoWait;
	}

// src/game/paper.js
/** The city at night, for whoever is in no room yet. */
	const NIGHT = "Backgrounds/BalconyNight.jpg";
	const SMALL = [100, 50];
	const sheet = {
		key: "",
		canvas: null
	};
	/** The page without anything on it. It only changes when what you can see changes. */
	function sheetNow() {
		const address = ChatRoomData || DrawGetCustomBackground(Player) !== void 0 ? roomOf() : NIGHT;
		const image = DrawGetImage(address);
		const dark = CharacterGetDarkFactor(Player);
		const tints = Player.GetTints();
		const key = JSON.stringify([
			address,
			!!image?.width,
			dark,
			tints
		]);
		if (key === sheet.key) return sheet.canvas;
		sheet.key = key;
		sheet.canvas ??= Object.assign(document.createElement("canvas"), {
			width: 2e3,
			height: 1e3
		});
		const ctx = sheet.canvas.getContext("2d");
		ctx.fillStyle = "#0B0D17";
		ctx.fillRect(0, 0, 2e3, 1e3);
		if (image?.width) {
			const small = document.createElement("canvas");
			[small.width, small.height] = SMALL;
			const tiny = small.getContext("2d");
			tiny.imageSmoothingQuality = "high";
			tiny.drawImage(image, 0, 0, ...SMALL);
			const veils = [...tints.map(({ r, g, b, a }) => `rgba(${r},${g},${b},${a})`)];
			for (const veil of [...veils, `rgba(0,0,0,${1 - .8 * dark})`]) {
				tiny.fillStyle = veil;
				tiny.fillRect(0, 0, ...SMALL);
			}
			ctx.imageSmoothingQuality = "high";
			ctx.filter = "blur(14px)";
			ctx.drawImage(small, -40, -20, 2080, 1040);
			ctx.filter = "none";
			ctx.fillStyle = "rgba(9,11,20,0.72)";
			ctx.fillRect(0, 0, 2e3, 1e3);
		}
		return sheet.canvas;
	}
	function drawPaper() {
		MainCanvas.drawImage(sheetNow(), 0, 0);
		addSurface(0, 0, 2e3, 1e3);
	}
	/** Down to where somebody has a room of their own on such a page, while they are drawn. */
	const niche = { bottom: null };
	const edge = {
		key: "",
		canvas: null
	};
	/**
	* The page once more, but only along the edges of such a room. Drawn over it, it lets the room
	* fade into the page, and no frame is to be seen.
	*/
	function edgeOf({ x, y, w, h }) {
		const key = [
			sheet.key,
			x,
			y,
			w,
			h
		].join();
		if (key === edge.key) return edge.canvas;
		edge.key = key;
		edge.canvas = Object.assign(document.createElement("canvas"), {
			width: w,
			height: h
		});
		const ctx = edge.canvas.getContext("2d");
		ctx.drawImage(sheet.canvas, -x, -y);
		ctx.globalCompositeOperation = "destination-out";
		const hole = document.createElement("canvas");
		[hole.width, hole.height] = [w, h];
		const inner = hole.getContext("2d");
		for (const [from, to, isDown] of [
			[
				0,
				w * .24,
				false
			],
			[
				w,
				w * .76,
				false
			],
			[
				0,
				h * .07,
				true
			],
			[
				h,
				h * .93,
				true
			]
		]) {
			const fade = inner.createLinearGradient(...isDown ? [
				0,
				from,
				0,
				to
			] : [
				from,
				0,
				to,
				0
			]);
			fade.addColorStop(0, "transparent");
			fade.addColorStop(.5, "rgba(0,0,0,0.5)");
			fade.addColorStop(1, "#000");
			inner.globalCompositeOperation = from === 0 && !isDown ? "source-over" : "destination-in";
			inner.fillStyle = fade;
			inner.fillRect(0, 0, w, h);
		}
		ctx.drawImage(hole, 0, 0);
		return edge.canvas;
	}
	/** Lets a picture on such a page fade out at its edges. */
	function fadeEdges(box) {
		if (sheet.canvas) MainCanvas.drawImage(edgeOf(box), box.x, box.y);
	}
	/** Somebody on such a page stands in a little room of their own. */
	function drawInNiche(x, y, zoom, drawThem) {
		const box = {
			x: Math.round(x - 10 * zoom),
			y: Math.max(0, Math.round(y - 20 * zoom)),
			w: Math.round(520 * zoom),
			h: Math.round(Math.min(1040 * zoom, 1e3 - Math.max(0, y - 20 * zoom)))
		};
		const { scene } = frame;
		stage.ctx = MainCanvas;
		let result;
		inBox(box, () => {
			drawRoom(MainCanvas, box);
			niche.bottom = Math.min(box.y + box.h - 44, 985);
			try {
				result = drawThem();
			} finally {
				niche.bottom = null;
			}
			drawInFront(frame.scene);
		});
		fadeEdges(box);
		addSurface(box.x + box.w * .12, box.y, box.w * .76, box.h, false);
		frame.scene = scene;
		return result;
	}

// src/look/room-plan.js
/** The part of the screen that people have to themselves. */
	const WIDTH = 1400;
	/** So many people are shown at once. The others are on the next pages. */
	const AT_ONCE = 5;
	/** How large people are, and where the floor is, for one person up to five. */
	const ZOOM = [
		.94,
		.94,
		.94,
		.88,
		.8
	];
	const FLOOR = [
		955,
		955,
		955,
		935,
		905
	];
	/** Two people do not stand at the two ends of the room. */
	const WIDEST_STEP = 480;
	/** The game draws somebody's shoes at this height of their picture. */
	const SHOES = 960;
	/** @typedef {{ zoom: number, floor: number, left: number, step: number }} Row */
	/** @returns {Row} the row for a number of people */
	function rowFor(count) {
		const people = Math.min(5, Math.max(1, count));
		const step = Math.min(WIDEST_STEP, WIDTH / people);
		const left = (WIDTH - step * (people - 1)) / 2;
		return {
			zoom: ZOOM[people - 1],
			floor: FLOOR[people - 1],
			left,
			step
		};
	}
	/** The place of one person: the left top corner of their picture, as the game counts it. */
	function placeIn(row, index) {
		const centre = row.left + index * row.step;
		return {
			centre,
			zoom: row.zoom,
			x: centre - 250 * row.zoom,
			y: row.floor - SHOES * row.zoom,
			floor: row.floor
		};
	}
	/** One step from where the row is to where it should be. */
	function moveRow(row, goal, part) {
		const moved = {};
		for (const key in goal) {
			const next = row[key] + (goal[key] - row[key]) * part;
			moved[key] = Math.abs(goal[key] - next) < .002 ? goal[key] : next;
		}
		return moved;
	}
	/**
	* Who comes first on a page. The last page is always full, so that people never change their
	* size from one page to the next.
	*/
	const lastStart = (total) => Math.max(0, total - 5);
	const pageStart = (start, total) => Math.min(Math.max(0, start), lastStart(total));
	/** The page that somebody is on. */
	const pageWith = (index, total) => pageStart(Math.floor(Math.max(0, index) / 5) * 5, total);
	/** One page back (-1) or further (1). After the last page comes the first. */
	function turnPage(start, total, by) {
		const last = lastStart(total);
		if (by > 0) return start >= last ? 0 : pageStart(start + 5, total);
		if (start <= 0) return last;
		return Math.max(0, (Math.ceil(start / 5) - 1) * 5);
	}
	const PLATE_HEIGHT = 44;
	/**
	* How high the name of somebody is. Other addons draw their signs along the top of the
	* picture, just like the game; then the name goes above those.
	*/
	const plateTop = ({ y }, hasSigns) => Math.max(6, hasSigns ? y - 44 - 4 : y - 10);
	/**
	* Who is under the mouse: whoever is nearest, unless the mouse is above or below them.
	* @param {ReturnType<typeof placeIn>[]} places
	*/
	function personAt(places, x, y) {
		let nearest = -1;
		let best = 1e400;
		places.forEach(({ centre, zoom, y: top, floor }, i) => {
			const away = Math.abs(x - centre);
			if (away > 250 * zoom || y < top || y > floor + 40 * zoom) return;
			if (away < best) [best, nearest] = [away, i];
		});
		return nearest;
	}

// src/look/pager.js
	const [X, Y, W, H] = [
		575,
		938,
		250,
		48
	];
	const SIDE = 58;
	/** Where it is, and where its two buttons are. */
	const PAGER = {
		box: [
			X,
			Y,
			W,
			H
		],
		back: [
			X,
			Y,
			SIDE,
			H
		],
		next: [
			X + W - SIDE,
			Y,
			SIDE,
			H
		]
	};
	/** @param {'back' | 'next' | null} under the button that the mouse is on */
	function drawPager(ctx, label, under) {
		ctx.save();
		drawShade(ctx, X - 20, Y - 10, W + 40, H + 20, "rgba(9,11,20,0.72)", 34);
		for (const side of ["back", "next"]) {
			const [x, y, w, h] = PAGER[side];
			const warm = warmth(`pager ${side}`, side === under);
			drawLight(ctx, x + w / 2 - 40, y + h / 2 - 40, 80, 80, void 0, warm);
			drawIcon(ctx, side === "back" ? "chevron-left" : "chevron-right", x + w / 2, y + h / 2, 28, warm > .45 ? PALE_VIOLET : INK);
		}
		if (label) drawLabel(ctx, label, X + W / 2, Y + H / 2, W - 116, {
			color: SOFT,
			limit: 22
		});
		ctx.restore();
	}

// src/game/look-room.js
/** What is being drawn now, and where everything was in the last frame. */
	const view = {
		row: null,
		places: [],
		/** Who stands at each of those places, as numbers in the game's list. */
		indexes: [],
		/** The person whose turn it is: their place, name and signs. */
		now: null,
		plates: [],
		/** Where a thermometer can be clicked. */
		meters: [],
		/** Whether the room picture has been drawn in this frame. */
		hasRoom: false,
		drawing: false
	};
	const EVERYWHERE = () => RectMakeRect(0, 0, 2e3, 1e3);
	/** Starts all over, as when somebody enters a room. */
	function resetRoom() {
		view.row = null;
		view.places = [];
		view.plates = [];
		view.meters = [];
		ChatRoomCharacterViewInitialize = true;
	}
	/** Where everybody stands now. The game can let them slide to a new place slowly. */
	function rowNow() {
		const goal = rowFor(ChatRoomCharacterViewCharacterCount);
		if (!Player.GraphicsSettings?.SmoothZoom || ChatRoomCharacterViewInitialize || !view.row) view.row = goal;
		else view.row = moveRow(view.row, goal, 1 - .9 ** (TimerRunInterval / 33));
		ChatRoomCharacterViewInitialize = false;
		return view.row;
	}
	/** The same people as the game would go through. Somebody who senses nothing is alone. */
	function indexesNow() {
		const list = [...ChatRoomCharacterDrawlist.keys()];
		return ChatRoomCharacterViewCharacterCountTotal === 1 ? list.filter((i) => ChatRoomCharacterDrawlist[i].IsPlayer()) : list;
	}
	/** Which five people are in view: whoever comes first of them, and in which room that was. */
	const page = {
		room: null,
		start: 0,
		total: 0,
		listing: false
	};
	/** The game has pages of ten, and keys for them: 0 is its first page and 10 its second. */
	const NEITHER = 5;
	/** Whether the game is asking who is there. It must not cut its list to ten then. */
	const isListing = () => page.listing;
	/** Lets the game find out who can be seen, then keeps only the page that is in view. */
	function listPeople(list) {
		if (!ChatRoomCharacterViewIsActive()) return list();
		const asked = {
			0: -1,
			10: 1
		}[ChatRoomCharacterViewOffset] ?? 0;
		page.listing = true;
		try {
			list();
		} finally {
			page.listing = false;
		}
		const everybody = ChatRoomCharacterDrawlist;
		const total = ChatRoomCharacterViewCharacterCountTotal;
		const isNew = page.room !== ChatRoomData?.Name;
		page.total = total;
		if (isNew) {
			page.room = ChatRoomData?.Name;
			page.start = pageWith(everybody.findIndex((C) => C.IsPlayer()), total);
		} else if (asked && total > 10) page.start = turnPage(page.start, total, asked);
		page.start = pageStart(page.start, total);
		ChatRoomCharacterViewOffset = NEITHER;
		if (total <= 5) return;
		ChatRoomCharacterDrawlist = everybody.slice(page.start, page.start + 5);
		ChatRoomCharacterViewCharacterCount = 5;
	}
	/** The game's own pages, for when the look is switched off. */
	function forgetPages() {
		page.room = null;
		if (ChatRoomCharacterViewOffset === NEITHER) ChatRoomCharacterViewOffset = 0;
	}
	const hasPages = () => page.total > 5 && ChatRoomCharacterViewIsActive();
	/** @returns {boolean} whether this click was meant for the pager */
	function clickPager() {
		if (!hasPages() || !MouseIn(...PAGER.box)) return false;
		const by = MouseIn(...PAGER.back) ? -1 : MouseIn(...PAGER.next) ? 1 : 0;
		if (by) page.start = turnPage(page.start, page.total, by);
		return true;
	}
	/** The game's button for its second page of ten is not needed next to our pager. */
	function dropPageButtons() {
		for (const name of ["NextCharacters", "PreviousCharacters"]) {
			const at = ChatRoomMenuButtons.indexOf(name);
			if (at >= 0) ChatRoomMenuButtons.splice(at, 1);
		}
	}
	let signs = {
		checked: 0,
		has: false
	};
	/** Whether another addon draws something above people. */
	function othersDrawSigns() {
		if (CurrentTime - signs.checked < 2e3 && CurrentTime >= signs.checked) return signs.has;
		const patched = bcModSdk.getPatchingInfo();
		const has = ["ChatRoomCharacterViewDrawOverlay", "ChatRoomDrawCharacterStatusIcons"].some((name) => patched.get(name)?.hookedByMods.some((mod) => mod !== "BCGO"));
		signs = {
			checked: CurrentTime,
			has
		};
		return has;
	}
	function drawEverybody(callback) {
		const row = rowNow();
		Object.assign(view, {
			indexes: indexesNow(),
			plates: [],
			meters: []
		});
		view.places = view.indexes.map((index) => placeIn(row, ChatRoomCharacterViewCharacterCount === 1 ? 0 : index));
		const hasSigns = othersDrawSigns();
		view.places.every((place, i) => {
			const C = ChatRoomCharacterDrawlist[view.indexes[i]];
			view.now = {
				C,
				place,
				top: plateTop(place, hasSigns),
				signs: []
			};
			const result = callback(view.indexes[i], place.x, place.y, 500 * place.zoom, place.zoom);
			view.plates.push(view.now);
			return !result;
		});
		view.now = null;
	}
	/** Calls back for the person under the mouse only, as if the mouse were in the game's place. */
	function findClicked(callback) {
		const tell = (i, y) => {
			const { x, zoom } = view.places[i];
			callback(view.indexes[i], x, y, 500 * zoom, zoom);
		};
		const plate = view.plates.findLastIndex(({ box }) => box && MouseIn(box.x, box.y, box.w, box.h));
		if (plate >= 0) {
			const { x, zoom } = view.places[plate];
			const left = Math.min(Math.max(x, MouseX - 499 * zoom), MouseX);
			callback(view.indexes[plate], left, MouseY - 950 * zoom, 500 * zoom, zoom);
			return;
		}
		const meter = view.meters.findLast(({ x, y, w, h }) => MouseIn(x, y, w, h));
		if (!meter && MouseX >= 1400) return;
		const i = meter ? meter.i : personAt(view.places, MouseX, MouseY);
		if (i < 0) return;
		const { y, zoom } = view.places[i];
		tell(i, Math.max(y, MouseY - 899 * zoom));
	}
	function goThroughEverybody(callback, isDrawing) {
		if (isDrawing) drawEverybody(callback);
		else findClicked(callback);
	}
	/** Lets the game draw the room and everybody in it, then their names on top of all. */
	function drawView(draw) {
		Object.assign(view, {
			drawing: true,
			hasRoom: false
		});
		let result;
		try {
			result = draw();
		} finally {
			Object.assign(view, {
				drawing: false,
				now: null
			});
		}
		for (const plate of view.plates) plate.box = drawName(MainCanvas, plate);
		if (hasPages() && !CommonPhotoMode) {
			const { start, total } = page;
			const label = Player.GetBlindLevel() < 3 ? `${start + 1} – ${start + 5} / ${total}` : "";
			const under = CommonIsMobile ? null : ["back", "next"].find((side) => MouseIn(...PAGER[side]));
			drawPager(MainCanvas, label, under);
		}
		return result;
	}
	/**
	* The game draws the room once behind every five people. Here it is one large room.
	* @returns {unknown[] | null} what to draw it with, or null when it is there already
	*/
	function placeRoom(args) {
		if (!view.drawing) return args;
		if (view.hasRoom) return null;
		view.hasRoom = true;
		return [
			args[0],
			EVERYWHERE(),
			...args.slice(2)
		];
	}
	/** Remembers the name for the plate. */
	function noteName(C) {
		if (view.now?.C !== C) return false;
		view.now.name = CharacterNickname(C);
		view.now.color = CommonIsColor(C.LabelColor) ? C.LabelColor : "White";
		return true;
	}
	const SIGNS = /^Icons\/(?!Rectangle\/)[\w/]+\.png$/;
	/** Whether the signs that the game draws now go to the plate instead. */
	let collecting = false;
	function collectSigns(draw) {
		if (!view.now) return draw();
		collecting = true;
		try {
			return draw();
		} finally {
			collecting = false;
		}
	}
	/** @returns {boolean} whether this picture is a sign that the plate shows */
	function noteSign(source) {
		if (!view.now || !SIGNS.test(source)) return false;
		if (source === "Icons/Whisper.png") view.now.whisper = true;
		else if (!collecting) return false;
		else if (source.startsWith("Icons/Status/")) view.now.status = source;
		else if (!view.now.signs.includes(source)) view.now.signs.push(source);
		return true;
	}
	function noteMeter(X, Y, Zoom) {
		if (!view.now) return;
		view.meters.push({
			i: view.plates.length,
			x: X,
			y: Y,
			w: 100 * Zoom,
			h: 500 * Zoom
		});
	}
	/** The part of the picture in which everybody is, for a photo. */
	function photoArea() {
		const { left, step } = rowFor(ChatRoomCharacterViewCharacterCount);
		if (ChatRoomCharacterViewCharacterCount > 2) return [
			0,
			0,
			WIDTH,
			1e3
		];
		const wide = 500 + step * (Math.max(1, ChatRoomCharacterViewCharacterCount) - 1);
		return [
			left - 250,
			0,
			wide,
			1e3
		];
	}
	/** Gives the chat its place at the side. The game's own handle for the map does the rest. */
	let isAtSide = false;
	function placeChat(on) {
		const atSide = on && CurrentScreen === "ChatRoom" && ChatRoomCharacterViewIsActive();
		if (atSide && ChatRoomMapViewSplitPosition !== 1400) ChatRoomMapViewSetSplitPosition(WIDTH);
		if (!atSide && isAtSide && CurrentScreen === "ChatRoom") {
			if (ChatRoomMapViewSplitPosition === 1400) ChatRoomMapViewSetSplitPosition(1e3);
		}
		if (CurrentScreen === "ChatRoom") isAtSide = atSide;
	}

// src/game/look.js
	const look = {
		on: false,
		/** The game is drawing a frame, not handling a click. */
		drawing: false,
		/** This page is white paper in the game. */
		paper: false
	};
	const SHEET = /^Backgrounds\/(Sheet|SheetWhite)\.jpg$/;
	/** The brick wall and the brown bar where people choose a club, a room, or a friend. */
	const WALLS = /^Backgrounds\/(BrickWall|Introduction)\.jpg$/;
	const AT_WALLS = [
		"ChatSelect",
		"ChatSearch",
		"FriendList"
	];
	const LETTERS = [
		"Inter",
		"Segoe UI",
		"Arial"
	];
	/** Our letters in place of the game's usual ones. Any other letters were somebody's choice. */
	function changeLetters(on) {
		CommonFontStacks.Arial[0] = on ? LETTERS : ["Arial"];
		for (const known of [
			CommonGetFontName,
			CommonGetFont,
			DrawingGetTextSize
		]) known.clearCache();
		MainCanvas.font = CommonGetFont(36);
		forgetSizes();
	}
	/** Switches the look on or off as a whole, whatever is on the screen. */
	function change(on) {
		look.on = on;
		changeLetters(on);
		dressPage(on);
		resetRoom();
		if (!on) forgetPages();
		placeChat(on);
		document.getElementById("InputChat")?.dispatchEvent(new InputEvent("input"));
		ChatRoomSep.UpdateDisplayNames();
		if (!on) dropPicker();
		if (CurrentCharacter) DialogResize(false);
		else CurrentScreenFunctions?.Resize?.(false);
		if (CurrentScreen === "ChatSearch") ChatSearchSetPageRelative(0);
	}
	/** How many are in the room, for whoever can see that. */
	function howMany() {
		if (CurrentScreen !== "ChatRoom" || !ChatRoomData || Player.GetBlindLevel() >= 3) return "";
		return `${ChatRoomCharacter.length} / ${ChatRoomData.Limit}`;
	}
	/** An admin is choosing a new place for somebody. */
	const isMoving = () => CurrentScreen === "ChatRoom" && !CurrentCharacter && ChatRoomCharacterViewMoveTarget !== null;
	const isUnder = (x, y, w, h) => MouseIn(x, y, w, h) && !CommonIsMobile;
	/** Things that must be done before the effects of this plugin see them. */
	const FIRST = {
		DrawProcess(args, next) {
			const on = settings.look && CurrentScreen !== "KinkyDungeon";
			if (on !== look.on) change(on);
			if (!on) return next(args);
			placeChat(true);
			tellPage({
				letters: CommonGetFontName(),
				people: howMany(),
				isWhispering: ChatRoomTargetMemberNumber >= 0
			});
			clearSurfaces();
			Object.assign(look, {
				drawing: true,
				paper: false
			});
			try {
				return next(args);
			} finally {
				look.drawing = false;
			}
		},
		DrawRoomBackground(args, next) {
			if (!look.on) return next(args);
			if (AT_WALLS.includes(CurrentScreen) && WALLS.test(args[0])) return next([NIGHT, ...args.slice(1)]);
			const placed = placeRoom(args);
			return placed ? next(placed) : void 0;
		},
		ChatRoomUpdateDisplay(args, next) {
			return look.on ? listPeople(() => next(args)) : next(args);
		},
		ChatRoomCharacterViewIsActive(args, next) {
			return !isListing() && next(args);
		},
		ChatRoomMenuBuild(args, next) {
			const result = next(args);
			if (look.on) dropPageButtons();
			return result;
		},
		/** The name of the room in the chat, without the dashes between it and its signs. */
		"ChatRoomSep._GetDisplayName"(args, next) {
			const parts = next(args);
			return look.on ? parts.filter((part) => part !== " - ") : parts;
		},
		ChatRoomClick(args, next) {
			return look.on && clickPager() ? void 0 : next(args);
		},
		ChatSearchResize(args, next) {
			const result = next(args);
			if (look.on) placePicker();
			return result;
		},
		ChatSearchGridUpdate(args, next) {
			return look.on ? listRooms((rooms) => next([rooms])) : next(args);
		},
		ChatSearchResultResponse(args, next) {
			noteAnswer();
			return next(args);
		},
		ChatSearchUnload(args, next) {
			dropPicker();
			return next(args);
		},
		/** Names of rooms have one size here. The game makes long ones smaller, one after another. */
		ElementFitText(args, next) {
			return look.on && args[0]?.matches(".chat-search-room-title") ? void 0 : next(args);
		},
		/** The game's web pages: some have a smaller place now. */
		ElementPositionFixed(args, next) {
			const [part, , , , , ...rest] = args;
			const place = look.on && placeOf(part?.id ?? part);
			return next(place ? [
				part,
				...place,
				...rest
			] : args);
		},
		ChatRoomCharacterViewLoopCharacters(args, next) {
			return look.on && look.drawing ? drawView(() => next(args)) : next(args);
		},
		DrawCharacter(args, next) {
			const [, x, y, zoom, options, canvas] = args;
			const target = options?.destCanvas ?? canvas ?? MainCanvas;
			if (!look.on || !look.paper || target !== MainCanvas) return next(args);
			return drawInNiche(x, y, zoom, () => next(args));
		}
	};
	/** Things that are drawn in place of what the game draws. */
	const LAST = {
		DrawRoomBackground(args, next) {
			look.paper = look.on && look.drawing && SHEET.test(args[0]);
			return look.paper ? drawPaper() : next(args);
		},
		DrawButton(args, next) {
			if (!look.on) return next(args);
			const [x, y, w, h, label, color, image, hint, off, hintPlace] = args;
			if (keep("button", {
				from: [
					x,
					y,
					w,
					h
				],
				label,
				image,
				hint,
				off
			})) return void 0;
			const isHere = isUnder(x, y, w, h);
			const hover = isHere && !off;
			if (!label && w === h && w < 75 && (image === "" || image === "Icons/Checked.png")) drawTick(MainCanvas, x, y, w, h, {
				ticked: !!image,
				hover,
				off
			});
			else if (!label && !image && isColourful(color)) {
				drawSwatch(MainCanvas, x, y, w, h, color, hover ? LIGHT_VIOLET : `${INK}99`, hover ? 4 : 1.5);
				addSurface(x, y, w, h, !isLight(color));
			} else {
				const face = off ? FACES.off : faceFor(color);
				drawButton(MainCanvas, x, y, w, h, {
					label,
					image,
					face,
					hover
				});
			}
			MainCanvas.font = CommonGetFont(36);
			if (hint && isHere && !CommonPhotoMode) DrawHoverElements.push(() => DrawButtonHover(...hintPlace ? RectGetFrame(hintPlace) : [
				x,
				y,
				w,
				h
			], hint));
		},
		DrawBackNextButton(args, next) {
			if (!look.on) return next(args);
			const [x, y, w, h, label, color, image, back, forth, off, arrow, hintPlace] = args;
			const side = Math.min(arrow ?? 1e400, w / 2);
			const hover = isUnder(x, y, w, h) && !off;
			const under = !hover ? null : MouseX > x + w - side ? "next" : MouseX <= x + side ? "back" : "middle";
			const face = off ? FACES.off : faceFor(color);
			drawBackNext(MainCanvas, x, y, w, h, {
				label,
				image,
				face,
				side,
				under
			});
			MainCanvas.font = CommonGetFont(36);
			if (hover) DrawHoverElements.push(() => {
				const text = MouseX < x + side ? back?.() : MouseX >= x + w - side ? forth?.() : "";
				DrawButtonHover(...hintPlace ? RectGetFrame(hintPlace) : [
					x,
					y,
					w,
					h
				], text);
			});
		},
		DrawButtonHover(args, next) {
			if (!look.on) return next(args);
			const [x, y, w, h, text] = args;
			if (text) drawHint(MainCanvas, text, {
				x,
				y,
				w,
				h
			}, MouseX > 1e3);
		},
		DrawText(args, next) {
			const [text, x, y] = args;
			if (keep("text", {
				text,
				from: [x, y]
			})) return void 0;
			return next(relit(args, 3, args[5]));
		},
		DrawTextFit(args, next) {
			return next(relit(args, 4));
		},
		DrawTextWrap(args, next) {
			if (!look.on) return next(args);
			const [text, x, y, w, h, color, back, ...rest] = args;
			if (keep("note", {
				text,
				from: [x, y]
			})) return void 0;
			if (back && isPaper(back)) {
				drawField(MainCanvas, x, y, w, h);
				return next([
					text,
					x,
					y,
					w,
					h,
					readable(color),
					void 0,
					...rest
				]);
			}
			if (back || !isOnDark(x + w / 2, y + h / 2)) return next(args);
			return next([
				text,
				x,
				y,
				w,
				h,
				readable(color),
				void 0,
				...rest
			]);
		},
		DrawRect(args, next) {
			const [x, y, w, h, color, canvas = MainCanvas] = args;
			if (!look.on || !look.drawing || canvas !== MainCanvas) return next(args);
			if (!(w > 24 && h > 24 && w * h < 15e5)) return next(args);
			if (isPaper(color) || CurrentCharacter && !isDark(color)) {
				const onDark = isOnDark(x + w / 2, y + h / 2);
				if (look.paper && onDark) return drawField(MainCanvas, x, y, w, h);
				if (CurrentCharacter && onDark && w > 100 && h > w) return drawTile(MainCanvas, x, y, w, h, {
					label: " ",
					face: faceFor(color)
				});
			}
			const result = next(args);
			addSurface(x, y, w, h, !isLight(color));
			return result;
		},
		DrawEmptyRect(args, next) {
			const [x, y, w, h, color, thickness, canvas = MainCanvas] = args;
			if (!look.on || canvas !== MainCanvas || !isOnDark(x + 2, y + 2)) return next(args);
			if (readable(color) === color) return next(args);
			if (!w || !h) return next([
				x,
				y,
				w,
				h,
				`${INK}30`,
				thickness,
				canvas
			]);
		},
		DrawProgressBar(args, next) {
			if (!look.on) return next(args);
			const [x, y, w, h, value, color, rest] = args;
			if (keep("bar", {
				from: [
					x,
					y,
					w,
					h
				],
				value
			})) return void 0;
			drawBar(MainCanvas, x, y, w, h, Math.min(100, Math.max(0, value)), color, rest);
		},
		DrawPreviewBox(args, next) {
			if (!look.on) return next(args);
			const [x, y, path, label, options] = args;
			const { Background, Vibrating, Border, Hover, Disabled, Icons, Width, Height } = options ?? {};
			const w = Width || 225;
			const h = Height || 275;
			const hover = Hover && MouseHovering(x, y, w, h);
			const face = Disabled ? FACES.off : faceFor(Background || "#fff");
			drawTile(MainCanvas, x, y, w, h, {
				label,
				face,
				border: Border,
				hover
			}, () => {
				const size = Math.min(w, h - (label ? 44 : 0)) - 26;
				const shake = () => Vibrating ? 1 + Math.floor(Math.random() * 3) : 0;
				const left = x + (w - size) / 2 + shake();
				const top = y + (h - (label ? 44 : 0) - size) / 2 + shake();
				if (path) DrawImageResize(path, left, top, size, size);
				DrawPreviewIcons(Icons ?? [], x + 12, y + 12);
			});
		},
		DrawAssetGroupZone(args, next) {
			const [C, zones, zoom, x, y, ratio, color, , fill, canvas = MainCanvas] = args;
			if (!look.on) return next(args);
			drawZones(canvas, {
				boxes: zones.map((zone) => DialogGetCharacterZone(C, zone, x, y, zoom, ratio)),
				isChosen: color === "#00FFFF",
				ring: ZONE_RINGS[color] ?? color,
				fill
			});
		},
		/** The game's icons, wherever they are drawn by themselves on something dark. */
		DrawImageEx(args, next) {
			const [source, ctx, x, y, options] = args;
			if (keep("image", {
				source,
				from: [x, y]
			})) return true;
			if (!look.on || ctx !== MainCanvas || typeof source !== "string" || !source.startsWith("Icons/")) return next(args);
			if (noteSign(source)) return true;
			const picture = DrawGetImage(source);
			if (!picture?.width) return next(args);
			const zoom = options?.Zoom ?? 1;
			const w = (options?.Width ?? picture.width) * zoom;
			const h = (options?.Height ?? picture.height) * zoom;
			if (isMoving() && w > 20) {
				drawShade(ctx, x - 12, y - 12, w + 24, h + 24, SEAT, 30);
				addSurface(x, y, w, h);
			}
			if (!isOnDark(x + w / 2, y + h / 2)) return next(args);
			const name = iconFor(source);
			if (!name) return next([
				inLight(picture),
				ctx,
				x,
				y,
				{
					...options,
					Width: w,
					Height: h
				}
			]);
			drawIcon(ctx, name, x + w / 2, y + h / 2, Math.min(w, h) * .62, colorOf(name));
			return true;
		},
		DrawCharacterName(args, next) {
			const [C, x, y, zoom, options] = args;
			if (!look.on || (options?.canvas ?? MainCanvas) !== MainCanvas) return next(args);
			if (noteName(C)) return void 0;
			const place = {
				centre: x + 250 * zoom,
				zoom
			};
			const color = CommonIsColor(C.LabelColor) ? C.LabelColor : "White";
			const below = niche.bottom ? niche.bottom - 58 : Math.min(950, y + 948 * zoom);
			const top = CurrentCharacter ? y + 6 : below;
			drawName(MainCanvas, {
				place,
				top,
				name: CharacterNickname(C),
				color,
				signs: []
			});
		},
		DrawStatus(args, next) {
			return look.on ? collectSigns(() => next(args)) : next(args);
		},
		ChatRoomDrawCharacterStatusIcons(args, next) {
			return look.on ? collectSigns(() => next(args)) : next(args);
		},
		DrawArousalThermometer(args, next) {
			if (look.on) noteMeter(...args);
			return next(args);
		},
		ChatRoomCharacterViewLoopCharacters(args, next) {
			return look.on ? goThroughEverybody(args[0], look.drawing) : next(args);
		},
		ChatRoomPhoto(args, next) {
			const isWhole = CurrentScreen === "ChatRoom" && !CurrentCharacter && args[4] === ChatRoomCharacter;
			if (!look.on || !isWhole || !ChatRoomCharacterViewIsActive()) return next(args);
			return next([...photoArea(), args[4]]);
		},
		/** Colours over the whole room reach as far as the room does. */
		ChatRoomDrawArousalOverlay(args, next) {
			if (!look.on || !ChatRoomCharacterViewIsActive()) return next(args);
			const before = ChatRoomMapViewSplitPosition;
			ChatRoomMapViewSplitPosition = 2e3;
			try {
				return next(args);
			} finally {
				ChatRoomMapViewSplitPosition = before;
			}
		},
		ChatRoomDrawArousalScreenFilter: allOverTheRoom,
		ChatRoomVibrationScreenFilter: allOverTheRoom,
		DialogDraw(args, next) {
			if (look.on) darkenDialog();
			return next(args);
		}
	};
	/** The game leaves black bars above and below a few people. In the wide room there are none. */
	function allOverTheRoom(args, next) {
		return next(look.on && ChatRoomCharacterViewIsActive() ? [
			0,
			1e3,
			...args.slice(2)
		] : args);
	}
	/** The arguments of a text, with a colour that can be read where it is drawn. */
	function relit(args, at, canvas = MainCanvas) {
		if (!look.on || !look.drawing || canvas !== MainCanvas || !isOnDark(args[1], args[2])) return args;
		const color = readable(args[at]);
		const lit = [...args];
		lit[at] = color;
		const back = args[at + 1];
		if (back && (color !== args[at] || readable(back) === back)) lit[at + 1] = void 0;
		return lit;
	}
	/** Behind the texts and buttons next to somebody who was clicked: the room gets dark there. */
	function darkenDialog() {
		const C = CharacterGetCurrent();
		if (CommonPhotoMode) return;
		const isTalk = DialogMenuMode === "dialog";
		if (!isTalk && !(C?.FocusGroup && C.AllowItem)) return;
		const [from, to] = isTalk ? [980, 1230] : [900, 1080];
		drawFall(MainCanvas, [
			from,
			0,
			2e3 - from,
			1e3
		], from, to, .88);
		const dark = (from + to) / 2;
		addSurface(dark, 0, 2e3 - dark, 1e3);
	}
	/** The game's colours for a part of somebody: free, with something on it, and blocked. */
	const ZONE_RINGS = {
		"#80808040": `${INK}80`,
		"#D5A30080": "#FCD34DD0",
		"#88000580": "#FCA5A5D0"
	};
	/**
	* The parts of somebody that can be clicked. A small ring shows each one, and soft light which
	* one the mouse is on or was chosen. Some have a colour: then the ring is full of it.
	*/
	function drawZones(ctx, { boxes, isChosen, ring, fill }) {
		const [[x0, y0, w0]] = boxes;
		const isHere = !CommonIsMobile && boxes.some((box) => MouseIn(...box));
		const warm = warmth(`zone ${Math.round(x0)},${Math.round(y0)},${Math.round(w0)}`, isHere);
		ctx.save();
		for (const [x, y, w, h] of boxes) {
			const around = [
				x - w * .2,
				y - h * .2,
				w * 1.4,
				h * 1.4
			];
			if (isChosen) drawLight(ctx, ...around, "rgba(139,92,246,0.85)");
			drawLight(ctx, ...around, void 0, warm);
			ctx.beginPath();
			ctx.arc(x + w / 2, y + h / 2, fill ? 9 : 5, 0, 2 * Math.PI);
			if (fill) {
				ctx.fillStyle = fill;
				ctx.fill();
			}
			ctx.lineWidth = 4;
			ctx.strokeStyle = "rgba(9,11,20,0.5)";
			ctx.stroke();
			ctx.lineWidth = 2;
			ctx.strokeStyle = isChosen || warm > .45 ? PALE_VIOLET : ring;
			ctx.stroke();
		}
		ctx.restore();
	}
	/**
	* Screens that are laid out anew. These come before the hooks of other addons, so that what
	* those draw there finds its place, too.
	*/
	const LAID_OUT = {
		MainHallDraw: drawHall,
		MainHallClick: clickHall,
		ChatSelectRun: drawLobby,
		ChatSelectClick: clickLobby,
		ChatSearchRun(draw) {
			MainCanvas.fillStyle = "rgba(9,11,20,0.86)";
			MainCanvas.fillRect(0, 0, 2e3, 1e3);
			return collect(draw, (kind) => kind === "button");
		},
		ChatSearchClick: () => {}
	};
	function installLook(mod) {
		for (const name in LAID_OUT) mod.hookFunction(name, 100, (args, next) => look.on ? LAID_OUT[name](() => next(args)) : next(args));
		for (const name in FIRST) mod.hookFunction(name, 1, FIRST[name]);
		for (const name in LAST) mod.hookFunction(name, -1, LAST[name]);
	}

// src/game/old-copy.js
	function silenceOldCopy(mod) {
		let isSilent = false;
		mod.hookFunction("DrawProcess", 2, (args, next) => {
			const old = globalThis.BCGPlus?.settings;
			if (old && !isSilent) {
				isSilent = true;
				for (const name in old) if (typeof old[name] === "boolean") old[name] = false;
				old.volume = 0;
				console.info("BCGO: \"Bondage Club Graphics+\" is the old name of this plugin. Please delete it.");
			}
			return next(args);
		});
	}

// src/game/settings-page.js
	const EXIT = [
		1815,
		75,
		90,
		90
	];
	const PREVIEW = {
		x: 1190,
		y: 200,
		w: 540,
		h: 740
	};
	const SWITCHES = [
		LOOK,
		...PARTS,
		...CHOICES
	];
	const checkbox = (i) => [
		150,
		136 + i * 49,
		42,
		42
	];
	const sliderY = (i) => 702 + i * 52;
	const strengthButton = (i) => [
		600 + i * 170,
		832,
		150,
		54
	];
	const idOf = ({ name }) => `bcgo-${name}`;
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
			inBox(PREVIEW, () => {
				const { x, y, w, h } = PREVIEW;
				DrawRoomBackground("Backgrounds/RainyStreetNight.jpg", RectMakeRect(x, y, w, h));
				DrawCharacter(Player, x + 85, y + 5, .74, { drawName: false });
				drawInFront(frame.scene);
			});
		} finally {
			frame.preview = false;
			frame.scene = null;
		}
		if (settings.look) fadeEdges(PREVIEW);
	}
	const settingsPage = {
		Identifier: "BCGO",
		ButtonText: "BCGO Settings",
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
			DrawText("- Bondage Club Graphical Overhaul -", 150, 105, "Black", "Gray");
			SWITCHES.forEach(([name, text], i) => {
				const [x, y, w, h] = checkbox(i);
				DrawText(text, x + 70, y + h / 2 + 1, "Black", "Gray");
				DrawButton(x, y, w, h, "", "White", settings[name] ? "Icons/Checked.png" : "");
			});
			SLIDERS.forEach(({ name, text, unit }, i) => {
				const idle = name !== "volume" && !settings.motion;
				DrawText(text, 150, sliderY(i), idle ? "Gray" : "Black", "Gray");
				DrawText(`${settings[name]}${unit}`, 985, sliderY(i), "Black", "Gray");
			});
			DrawText("Strength", 150, 860, "Black", "Gray");
			DrawText("Only you see and hear this. Blindfolds hide as much as before.", 150, 928, "Black", "Gray");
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
			SWITCHES.forEach(([name], i) => {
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
		const mod = bcModSdk.registerMod({
			name: "BCGO",
			fullName: "Bondage Club Graphical Overhaul",
			version,
			repository: homepage
		});
		installHooks(mod);
		installLook(mod);
		silenceOldCopy(mod);
		PreferenceRegisterExtensionSetting(settingsPage);
		globalThis.BCGO = Object.freeze({
			version,
			settings,
			surfaceOf
		});
	}
	if (typeof bcModSdk !== "undefined" && typeof DrawRoomBackground === "function" && !globalThis.BCGO) start();

})();