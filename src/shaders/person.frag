#version 300 es
// Lights one character. The drawings are flat, so their roundness is guessed from
// their outline: near an edge the surface turns away from us, towards that edge.
precision highp float;
uniform sampler2D tex, surface; // surface: red is gloss, green is metal, blue is shade
uniform vec2 px;
uniform vec3 top, bottom, key;
uniform vec2 toLight;
uniform float level, power, amount, flip, shine, depth, crisp, blurred;
in vec2 uv; out vec4 result;

vec2 outward(float radius, float lod) {
	vec2 sum = vec2(0.0);
	for (int i = 0; i < 12; i++) {
		float angle = float(i) * 0.5235988;
		vec2 d = vec2(cos(angle), sin(angle));
		sum -= d * textureLod(tex, uv + d * radius * px, lod).a;
	}
	return sum / 3.0;
}

float brightness(vec2 at, float lod) { return dot(textureLod(tex, at, lod).rgb, vec3(0.2126, 0.7152, 0.0722)); }

// Which way the surface of a shiny thing faces: its own outline gives the big
// round shape, and the painted folds (brighter means facing us) the small one.
vec3 facing(vec2 broad) {
	vec2 piece = vec2(0.0);
	for (int i = 0; i < 8; i++) {
		float angle = float(i) * 0.7853982;
		vec2 d = vec2(cos(angle), sin(angle));
		vec2 m = textureLod(surface, uv + d * 13.0 * px, 3.0).rg;
		piece -= d * max(m.r, m.g);
	}
	vec2 dx = vec2(3.0 * px.x, 0.0), dy = vec2(0.0, 3.0 * px.y);
	vec2 fold = vec2(brightness(uv - dx, 1.5) - brightness(uv + dx, 1.5), brightness(uv - dy, 1.5) - brightness(uv + dy, 1.5));
	fold /= brightness(uv, 3.0) + 0.22;
	vec2 tilt = broad * 0.62 + piece * 0.12 + clamp(fold, -1.0, 1.0) * 0.3;
	tilt *= min(1.0, 0.96 / max(length(tilt), 0.001));
	return vec3(tilt, sqrt(1.0 - dot(tilt, tilt)));
}

void main() {
	vec4 c = texture(tex, uv);
	if (c.a < 0.004) { result = vec4(0.0); return; }
	vec3 flat_ = c.rgb / c.a;
	if (crisp > 0.0) {
		vec4 around = textureLod(tex, uv, blurred);
		flat_ += clamp((flat_ - around.rgb / max(around.a, 0.01)) * crisp, -0.1, 0.1) * smoothstep(0.6, 1.0, around.a);
	}
	vec3 base = pow(clamp(flat_, 0.0, 1.0), vec3(2.2));

	vec2 broad = outward(30.0, 4.0);
	float form = clamp(dot(broad, toLight), -1.0, 1.0);
	float across = clamp((uv.x - 0.5) / px.x / 156.0, -1.0, 1.0) * toLight.x; // a body is about that wide
	float side = clamp(form * 0.8 + across * 0.6, -1.0, 1.0);
	float rim = smoothstep(0.25, 0.95, dot(outward(7.0, 2.0), toLight));

	float down = mix(uv.y, 1.0 - uv.y, flip);
	vec3 ambient = mix(top, bottom, smoothstep(0.35, 1.0, down)) * (1.0 - 0.5 * power);
	vec3 direct = key * power * 1.15 * pow(0.5 + 0.5 * side, 1.5);
	vec3 light = (ambient + direct) * level * mix(1.06, 0.82, smoothstep(0.4, 1.0, down));
	light = mix(vec3(1.0), light, amount);
	vec3 lit = base * max(light, vec3(0.0));
	lit += key * rim * power * amount * (0.07 + 0.8 * base) * (0.4 + 0.6 * level);

	vec3 clothes = texture(surface, uv).rgb;
	// Shade under a collar or a skirt: darker, and deeper in colour than grey would be.
	float shade = min(clothes.b * depth, 1.0);
	lit *= mix(1.0, 0.5, shade) * pow(max(base, vec3(0.03)), vec3(0.24 * shade));

	vec2 material = clothes.rg * shine;
	if (max(material.r, material.g) > 0.02) {
		vec3 n = facing(broad);
		float latex = smoothstep(0.55, 0.95, material.r), leather = material.r * (1.0 - latex);
		vec3 toEye = vec3(0.0, 0.0, 1.0);
		vec3 lamp = normalize(vec3(toLight * 0.85, 0.7) + toEye);
		vec3 window = normalize(vec3(-toLight.x * 0.95, toLight.y * 0.5, 0.45) + toEye); // a weaker reflection opposite
		float a = max(dot(n, lamp), 0.0), b = max(dot(n, window), 0.0);
		vec3 glint = key * (0.4 + 0.6 * power) * (0.35 + 0.65 * level);
		vec3 sky = top * (0.3 + 0.7 * level);
		// Highlights the artist painted get brighter, so the shine follows the drawing.
		float here = brightness(uv, 0.5), nearby = brightness(uv, 4.0);
		float painted = smoothstep(0.05, 0.7, (here - nearby) / (nearby + 0.12));
		// The outermost edge turns away too fast to catch anything.
		float inside = 1.0 - smoothstep(0.75, 1.0, length(broad));

		lit = mix(lit, lit * 0.88, latex); // glossy things are darker where nothing reflects
		lit += glint * latex * (inside * (pow(a, 90.0) * 0.5 + pow(a, 24.0) * 0.05) + painted * (0.15 + 0.5 * a * a));
		lit += glint * leather * (inside * pow(a, 30.0) * (0.03 + 0.5 * base) + painted * 0.22 * a);
		lit += sky * latex * inside * pow(b, 60.0) * 0.14;

		// Metal mirrors the room: bright from above, dark from below, in its own colour.
		float upward = mix(-n.y, n.y, flip);
		vec3 mirror = mix(bottom * 0.35, top * 1.5, smoothstep(-0.25, 0.4, upward)) * (0.3 + 0.7 * level);
		vec3 metal = lit * 0.55 + (base + 0.04) * mirror * 0.75 + glint * (0.3 + 0.7 * base) * pow(a, 45.0) * 1.1;
		lit = mix(lit, metal, material.g);
	}

	result = vec4(pow(clamp(lit, 0.0, 1.0), vec3(1.0 / 2.2)) * c.a, c.a);
}
