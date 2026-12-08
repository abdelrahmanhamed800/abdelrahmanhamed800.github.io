/* Audio-reactive glass crystal for the Quran player.
   Plain WebGL, no dependencies, no external assets.
   Public API: window.QuranViz.create(canvas) -> viz | null */
(function () {
    'use strict';

    /* ---------- tiny matrix helpers (column major, like OpenGL) ---------- */
    function ident(o) {
        o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0;
        o[4] = 0; o[5] = 1; o[6] = 0; o[7] = 0;
        o[8] = 0; o[9] = 0; o[10] = 1; o[11] = 0;
        o[12] = 0; o[13] = 0; o[14] = 0; o[15] = 1;
        return o;
    }
    function perspective(o, fovy, aspect, near, far) {
        var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
        ident(o);
        o[0] = f / aspect;
        o[5] = f;
        o[10] = (far + near) * nf;
        o[11] = -1;
        o[14] = 2 * far * near * nf;
        o[15] = 0;
        return o;
    }
    function translate(o, x, y, z) { ident(o); o[12] = x; o[13] = y; o[14] = z; return o; }
    function scaleM(o, x, y, z) { ident(o); o[0] = x; o[5] = y; o[10] = z; return o; }
    function rotX(o, a) {
        var c = Math.cos(a), s = Math.sin(a);
        ident(o); o[5] = c; o[6] = s; o[9] = -s; o[10] = c; return o;
    }
    function rotY(o, a) {
        var c = Math.cos(a), s = Math.sin(a);
        ident(o); o[0] = c; o[2] = -s; o[8] = s; o[10] = c; return o;
    }
    function rotAxis(o, ax, ay, az, a) {
        var l = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
        ax /= l; ay /= l; az /= l;
        var c = Math.cos(a), s = Math.sin(a), t = 1 - c;
        ident(o);
        o[0] = t * ax * ax + c;      o[1] = t * ax * ay + s * az; o[2] = t * ax * az - s * ay;
        o[4] = t * ax * ay - s * az; o[5] = t * ay * ay + c;      o[6] = t * ay * az + s * ax;
        o[8] = t * ax * az + s * ay; o[9] = t * ay * az - s * ax; o[10] = t * az * az + c;
        return o;
    }
    /* out must be distinct from a and b */
    function mul(out, a, b) {
        var a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
        var a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
        var a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
        var a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
        for (var c = 0; c < 4; c++) {
            var b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
            out[c * 4] = a00 * b0 + a10 * b1 + a20 * b2 + a30 * b3;
            out[c * 4 + 1] = a01 * b0 + a11 * b1 + a21 * b2 + a31 * b3;
            out[c * 4 + 2] = a02 * b0 + a12 * b1 + a22 * b2 + a32 * b3;
            out[c * 4 + 3] = a03 * b0 + a13 * b1 + a23 * b2 + a33 * b3;
        }
        return out;
    }
    function mat3of(o, m) {
        o[0] = m[0]; o[1] = m[1]; o[2] = m[2];
        o[3] = m[4]; o[4] = m[5]; o[5] = m[6];
        o[6] = m[8]; o[7] = m[9]; o[8] = m[10];
        return o;
    }

    /* ---------- geometry ---------- */
    /* Hexagonal gem: flat table on top, crown, girdle, and a pavilion
       running down to a single point, the way the reference crystal reads. */
    function hexGem() {
        var rings = [
            { y: 0.88, r: 0.56 },
            { y: 0.30, r: 1.10 },
            { y: -0.10, r: 1.30 }
        ];
        var seg = 6, verts = [], faces = [], idx = [], i, j;
        for (i = 0; i < rings.length; i++) {
            var row = [];
            for (j = 0; j < seg; j++) {
                var a = (j / seg) * Math.PI * 2 + Math.PI / 6;
                row.push(verts.length);
                verts.push([Math.cos(a) * rings[i].r, rings[i].y, Math.sin(a) * rings[i].r]);
            }
            idx.push(row);
        }
        var top = verts.length;
        verts.push([0, rings[0].y, 0]);
        for (j = 0; j < seg; j++) faces.push([top, idx[0][j], idx[0][(j + 1) % seg]]);
        for (j = 0; j < seg; j++) {
            var a0 = idx[0][j], a1 = idx[0][(j + 1) % seg], b0 = idx[1][j], b1 = idx[1][(j + 1) % seg];
            faces.push([a0, b0, b1], [a0, b1, a1]);
        }
        for (j = 0; j < seg; j++) {
            var c0 = idx[1][j], c1 = idx[1][(j + 1) % seg], d0 = idx[2][j], d1 = idx[2][(j + 1) % seg];
            faces.push([c0, d0, d1], [c0, d1, c1]);
        }
        var apex = verts.length;
        verts.push([0, -1.34, 0]);
        for (j = 0; j < seg; j++) faces.push([idx[2][j], apex, idx[2][(j + 1) % seg]]);
        return { verts: verts, faces: faces };
    }

    function faceBuffer(geo) {
        var out = new Float32Array(geo.faces.length * 27);
        var bary = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
        var k = 0;
        for (var i = 0; i < geo.faces.length; i++) {
            var A = geo.verts[geo.faces[i][0]], B = geo.verts[geo.faces[i][1]], C = geo.verts[geo.faces[i][2]];
            var ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
            var vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
            var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
            var nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
            nx /= nl; ny /= nl; nz /= nl;
            var cx = (A[0] + B[0] + C[0]) / 3, cy = (A[1] + B[1] + C[1]) / 3, cz = (A[2] + B[2] + C[2]) / 3;
            if (nx * cx + ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
            var tri = [A, B, C];
            for (var j = 0; j < 3; j++) {
                out[k++] = tri[j][0]; out[k++] = tri[j][1]; out[k++] = tri[j][2];
                out[k++] = nx; out[k++] = ny; out[k++] = nz;
                out[k++] = bary[j][0]; out[k++] = bary[j][1]; out[k++] = bary[j][2];
            }
        }
        return out;
    }

    function edgeBuffer(geo) {
        var seen = {}, lines = [];
        for (var i = 0; i < geo.faces.length; i++) {
            var f = geo.faces[i];
            for (var e = 0; e < 3; e++) {
                var a = f[e], b = f[(e + 1) % 3];
                var key = a < b ? a + '_' + b : b + '_' + a;
                if (seen[key]) continue;
                seen[key] = 1;
                lines.push(geo.verts[a], geo.verts[b]);
            }
        }
        var out = new Float32Array(lines.length * 3);
        for (var m = 0; m < lines.length; m++) {
            out[m * 3] = lines[m][0]; out[m * 3 + 1] = lines[m][1]; out[m * 3 + 2] = lines[m][2];
        }
        return out;
    }

    /* Dense glowing knot inside the crystal: several interleaved torus-knot
       filaments, each tilted a little so the mass has depth. */
    function knotBuffer(copies, segs, R, r, p, q) {
        var out = [];
        for (var c = 0; c < copies; c++) {
            var spin = (c / copies) * Math.PI * 2;
            var m = new Float32Array(16), my = new Float32Array(16), mx = new Float32Array(16);
            rotY(my, spin * 0.6 + 0.35);
            rotX(mx, 0.9 + c * 0.4);
            mul(m, mx, my);
            var prev = null;
            for (var i = 0; i <= segs; i++) {
                var t = (i / segs) * Math.PI * 2 + spin;
                var rr = R + r * Math.cos(q * t);
                var x = rr * Math.cos(p * t), y = rr * Math.sin(p * t), z = r * Math.sin(q * t) * 1.6;
                var px = m[0] * x + m[4] * y + m[8] * z;
                var py = m[1] * x + m[5] * y + m[9] * z;
                var pz = m[2] * x + m[6] * y + m[10] * z;
                if (prev) out.push(prev[0], prev[1], prev[2], px, py, pz);
                prev = [px, py, pz];
            }
        }
        return new Float32Array(out);
    }

    function particleBuffer(count) {
        var out = new Float32Array(count * 4);
        for (var i = 0; i < count; i++) {
            var u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
            var s = Math.sqrt(1 - u * u);
            var r = Math.pow(Math.random(), 0.55);
            out[i * 4] = Math.cos(th) * s * r * 0.62;
            out[i * 4 + 1] = u * r * 0.80 - 0.15;
            out[i * 4 + 2] = Math.sin(th) * s * r * 0.62;
            out[i * 4 + 3] = Math.random();
        }
        return out;
    }

    function starBuffer(count) {
        var out = new Float32Array(count * 4);
        for (var i = 0; i < count; i++) {
            var u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
            var r = 5 + Math.random() * 8;
            var s = Math.sqrt(1 - u * u);
            out[i * 4] = Math.cos(th) * s * r;
            out[i * 4 + 1] = u * r * 0.85;
            out[i * 4 + 2] = -6 - Math.abs(Math.sin(th) * s * r) * 3;
            out[i * 4 + 3] = Math.random();
        }
        return out;
    }

    /* ---------- shaders ---------- */
    var VS_LINE =
        'attribute vec3 aPos;' +
        'attribute float aSeed;' +
        'uniform mat4 uMVP;' +
        'uniform mat4 uModel;' +
        'uniform float uTime;' +
        'uniform mediump float uAmp;' +
        'uniform float uDisp;' +
        'uniform float uSize;' +
        'varying mediump float vFade;' +
        'void main(){' +
        '  vec3 p = aPos;' +
        '  if (uDisp > 0.0) {' +
        '    float n = sin(aPos.x * 5.1 + uTime * 1.9) * cos(aPos.y * 4.3 - uTime * 1.4) * sin(aPos.z * 4.7 + uTime * 1.1);' +
        '    vec3 dir = normalize(aPos + vec3(0.0001));' +
        '    p += dir * uDisp * (0.45 + 0.55 * n) * (0.4 + uAmp * 1.8);' +
        '  }' +
        '  vec4 wp = uModel * vec4(p, 1.0);' +
        '  gl_Position = uMVP * wp;' +
        '  gl_PointSize = uSize * (0.45 + 0.9 * aSeed);' +
        '  vFade = 0.55 + 0.45 * abs(sin(uTime * 0.9 + aSeed * 6.2831));' +
        '}';

    var FS_LINE =
        'precision mediump float;' +
        'uniform mediump vec3 uColor;' +
        'uniform mediump float uAlpha;' +
        'uniform mediump float uAmp;' +
        'uniform mediump float uSoft;' +
        'varying mediump float vFade;' +
        'void main(){' +
        '  float a = uAlpha * vFade * (0.75 + 0.7 * uAmp);' +
        '  if (uSoft > 0.5) { float d = length(gl_PointCoord - vec2(0.5)); a *= smoothstep(0.5, 0.0, d); a *= smoothstep(0.5, 0.0, d); }' +
        '  gl_FragColor = vec4(uColor * (1.0 + uAmp * 0.5), a);' +
        '}';

    var VS_FACE =
        'attribute vec3 aPos;' +
        'attribute vec3 aNor;' +
        'attribute vec3 aBary;' +
        'uniform mat4 uMVP;' +
        'uniform mat4 uModel;' +
        'uniform mat3 uN3;' +
        'varying mediump vec3 vN;' +
        'varying mediump vec3 vV;' +
        'varying mediump vec3 vW;' +
        'varying mediump vec3 vBary;' +
        'void main(){' +
        '  vec4 wp = uModel * vec4(aPos, 1.0);' +
        '  vN = uN3 * aNor;' +
        '  vV = -wp.xyz;' +
        '  vW = wp.xyz;' +
        '  vBary = aBary;' +
        '  gl_Position = uMVP * wp;' +
        '}';

    var FS_FACE =
        'precision mediump float;' +
        'varying mediump vec3 vN;' +
        'varying mediump vec3 vV;' +
        'varying mediump vec3 vW;' +
        'varying mediump vec3 vBary;' +
        'uniform mediump float uAmp;' +
        'uniform mediump vec3 uBase;' +
        'uniform mediump vec3 uEdge;' +
        'void main(){' +
        '  vec3 n = normalize(vN);' +
        '  vec3 v = normalize(vV);' +
        '  float fres = pow(1.0 - abs(dot(n, v)), 2.4);' +
        '  vec3 L = normalize(vec3(0.42, 0.82, 0.72));' +
        '  float diff = max(0.0, dot(n, L));' +
        '  vec3 H = normalize(L + v);' +
        '  float spec = pow(max(0.0, dot(n, H)), 40.0);' +
        '  float inner = pow(max(0.0, dot(n, -v)), 1.5);' +
        '  float m = min(min(vBary.x, vBary.y), vBary.z);' +
        '  float border = 1.0 - smoothstep(0.006, 0.034, m);' +
        '  vec3 body = uBase * (0.95 + 1.05 * diff) + uBase * 1.1 * inner + vec3(0.95, 0.92, 1.0) * (1.3 * spec) + uEdge * (0.8 * fres);' +
        '  vec3 edge = uEdge * 1.35 + vec3(0.85, 0.80, 1.0) * (0.5 * spec);' +
        '  float aBody = 0.78 + 0.16 * fres + 0.14 * diff + uAmp * 0.05;' +
        '  float aEdge = 0.32 + 0.22 * fres;' +
        '  vec3 c = mix(body, edge, border);' +
        '  float a = mix(aBody, aEdge, border);' +
        '  gl_FragColor = vec4(c * (1.0 + 0.5 * fres + uAmp * 0.5), a);' +
        '}';

    var VS_GLOW =
        'attribute vec2 aPos;' +
        'attribute vec2 aUv;' +
        'uniform mat4 uMVP;' +
        'varying mediump vec2 vUv;' +
        'void main(){ vUv = aUv; gl_Position = uMVP * vec4(aPos, 0.0, 1.0); }';

    var FS_GLOW =
        'precision mediump float;' +
        'varying mediump vec2 vUv;' +
        'uniform mediump vec3 uColor;' +
        'uniform mediump float uIntensity;' +
        'uniform mediump float uPower;' +
        'void main(){' +
        '  float d = length(vUv - 0.5) * 2.0;' +
        '  float a = pow(max(0.0, 1.0 - d), uPower);' +
        '  gl_FragColor = vec4(uColor * a * uIntensity, a * uIntensity);' +
        '}';

    function compile(gl, type, src) {
        var s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
            gl.deleteShader(s);
            return null;
        }
        return s;
    }
    function program(gl, vs, fs) {
        var v = compile(gl, gl.VERTEX_SHADER, vs);
        var f = compile(gl, gl.FRAGMENT_SHADER, fs);
        if (!v || !f) return null;
        var p = gl.createProgram();
        gl.attachShader(p, v);
        gl.attachShader(p, f);
        gl.linkProgram(p);
        gl.deleteShader(v);
        gl.deleteShader(f);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
        return p;
    }

    function create(canvas) {
        var coarse = false;
        try { coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { coarse = false; }
        var smallScreen = (canvas.clientWidth || window.innerWidth || 1024) < 720 || coarse;
        var opts = { alpha: true, antialias: !smallScreen, premultipliedAlpha: false, depth: true, powerPreference: 'low-power' };
        var gl = null;
        try { gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts); } catch (e) { gl = null; }
        if (!gl) return null;

        var pLine = program(gl, VS_LINE, FS_LINE);
        var pFace = program(gl, VS_FACE, FS_FACE);
        var pGlow = program(gl, VS_GLOW, FS_GLOW);
        if (!pLine || !pFace || !pGlow) return null;

        var geo = hexGem();
        var faceData = faceBuffer(geo);
        var edgeData = edgeBuffer(geo);
        var coreData = particleBuffer(80);
        var coreCount = coreData.length / 4;
        var starData = starBuffer(340);

        function buf(data) {
            var b = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, b);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
            return b;
        }
        var bFaces = buf(faceData);
        var bEdges = buf(edgeData);
        var bCore = buf(coreData);
        var bStars = buf(starData);
        var bQuad = buf(new Float32Array([-1, -1, 0, 0, 1, -1, 1, 0, -1, 1, 0, 1, 1, 1, 1, 1]));

        var u = {
            line: {
                mvp: gl.getUniformLocation(pLine, 'uMVP'),
                model: gl.getUniformLocation(pLine, 'uModel'),
                time: gl.getUniformLocation(pLine, 'uTime'),
                amp: gl.getUniformLocation(pLine, 'uAmp'),
                disp: gl.getUniformLocation(pLine, 'uDisp'),
                size: gl.getUniformLocation(pLine, 'uSize'),
                color: gl.getUniformLocation(pLine, 'uColor'),
                alpha: gl.getUniformLocation(pLine, 'uAlpha'),
                soft: gl.getUniformLocation(pLine, 'uSoft'),
                aPos: gl.getAttribLocation(pLine, 'aPos'),
                aSeed: gl.getAttribLocation(pLine, 'aSeed')
            },
            face: {
                mvp: gl.getUniformLocation(pFace, 'uMVP'),
                model: gl.getUniformLocation(pFace, 'uModel'),
                n3: gl.getUniformLocation(pFace, 'uN3'),
                amp: gl.getUniformLocation(pFace, 'uAmp'),
                base: gl.getUniformLocation(pFace, 'uBase'),
                edge: gl.getUniformLocation(pFace, 'uEdge'),
                aPos: gl.getAttribLocation(pFace, 'aPos'),
                aNor: gl.getAttribLocation(pFace, 'aNor'),
                aBary: gl.getAttribLocation(pFace, 'aBary')
            },
            glow: {
                mvp: gl.getUniformLocation(pGlow, 'uMVP'),
                color: gl.getUniformLocation(pGlow, 'uColor'),
                intensity: gl.getUniformLocation(pGlow, 'uIntensity'),
                power: gl.getUniformLocation(pGlow, 'uPower'),
                aPos: gl.getAttribLocation(pGlow, 'aPos'),
                aUv: gl.getAttribLocation(pGlow, 'aUv')
            }
        };

        var proj = new Float32Array(16), view = new Float32Array(16), vp = new Float32Array(16);
        var model = new Float32Array(16), mvp = new Float32Array(16), n3 = new Float32Array(9);
        var t1 = new Float32Array(16), t2 = new Float32Array(16), t3 = new Float32Array(16);

        /* tint palette: violet glass with a lavender rim */
        var BASE = [0.46, 0.30, 0.92];
        var RIM = [0.80, 0.66, 1.0];
        var CORE = [0.80, 0.52, 1.0];

        var visible = false, disposed = false, playing = false, reduced = false;
        var raf = 0, timer = 0, t0 = 0, last = 0, acc = 0, frames = 0, fps = 60;
        var inView = true, lastDraw = 0, drewStatic = 0, drawMs = 0, io = null;
        var amp = 0, low = 0, high = 0, freq = null;
        var analyser = null;

        try { reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { reduced = false; }

        var dim = { w: 1, h: 1, aspect: 1 }, lastCw = 0, lastCh = 0, narrowMode = smallScreen;
        function sizeNow() {
            var cw = canvas.clientWidth || 1, ch = canvas.clientHeight || 1;
            if (cw === lastCw && ch === lastCh && canvas.width > 1) return dim;
            lastCw = cw; lastCh = ch;
            narrowMode = cw < 720 || coarse;
            var dpr = narrowMode ? 0.9 : Math.min(window.devicePixelRatio || 1, 1.75);
            var w = Math.max(1, Math.round(cw * dpr));
            var h = Math.max(1, Math.round(ch * dpr));
            if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
            dim.w = w; dim.h = h; dim.aspect = w / Math.max(1, h);
            return dim;
        }

        function sample(now) {
            var target, tl, th;
            if (analyser) {
                if (!freq || freq.length !== analyser.frequencyBinCount) freq = new Uint8Array(analyser.frequencyBinCount);
                analyser.getByteFrequencyData(freq);
                var n = freq.length, sum = 0, lsum = 0, hsum = 0;
                var lEnd = Math.max(2, Math.floor(n * 0.18)), hStart = Math.floor(n * 0.55);
                for (var i = 0; i < n; i++) {
                    sum += freq[i];
                    if (i < lEnd) lsum += freq[i];
                    if (i >= hStart) hsum += freq[i];
                }
                target = (sum / n) / 255 * 2.2;
                tl = (lsum / lEnd) / 255 * 1.6;
                th = (hsum / Math.max(1, n - hStart)) / 255 * 3.0;
            } else {
                var s = now / 1000;
                target = 0.16 + 0.06 * Math.sin(s * 0.9) + 0.04 * Math.sin(s * 2.3);
                tl = 0.14 + 0.05 * Math.sin(s * 0.6);
                th = 0.10 + 0.04 * Math.sin(s * 1.7 + 1.0);
            }
            if (!playing && !analyser) target *= 0.55;
            amp += (Math.min(1.3, Math.max(0, target)) - amp) * 0.16;
            low += (Math.min(1, Math.max(0, tl)) - low) * 0.12;
            high += (Math.min(1, Math.max(0, th)) - high) * 0.12;
        }

        function quad(scaleX, scaleY, px, py, pz, color, intensity, power, rotx) {
            scaleM(t1, scaleX, scaleY, 1);
            if (rotx) { rotX(t2, rotx); mul(t3, t1, t2); } else { t3.set(t1); }
            translate(t1, px, py, pz);
            mul(model, t1, t3);
            mul(mvp, vp, model);
            gl.uniformMatrix4fv(u.glow.mvp, false, mvp);
            gl.uniform3fv(u.glow.color, color);
            gl.uniform1f(u.glow.intensity, intensity);
            gl.uniform1f(u.glow.power, power);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }

        function draw(now) {
            var dim = sizeNow();
            if (dim.w < 4 || dim.h < 4) return;
            sample(now);
            var t = (now - t0) / 1000;

            gl.viewport(0, 0, dim.w, dim.h);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.enable(gl.BLEND);
            gl.disable(gl.DEPTH_TEST);
            gl.depthMask(false);

            perspective(proj, 0.78, dim.aspect, 0.1, 60);
            translate(view, 0, 0, -5.2);
            mul(vp, proj, view);

            /* stars */
            gl.useProgram(pLine);
            gl.uniformMatrix4fv(u.line.mvp, false, vp);
            gl.uniformMatrix4fv(u.line.model, false, ident(t1));
            gl.uniform1f(u.line.time, t);
            gl.uniform1f(u.line.amp, amp * 0.4);
            gl.uniform1f(u.line.disp, 0);
            gl.uniform1f(u.line.size, 2.6);
            gl.uniform3fv(u.line.color, [0.86, 0.82, 1.0]);
            gl.uniform1f(u.line.alpha, 0.85);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            gl.bindBuffer(gl.ARRAY_BUFFER, bStars);
            gl.enableVertexAttribArray(u.line.aPos);
            gl.vertexAttribPointer(u.line.aPos, 3, gl.FLOAT, false, 16, 0);
            gl.enableVertexAttribArray(u.line.aSeed);
            gl.vertexAttribPointer(u.line.aSeed, 1, gl.FLOAT, false, 16, 12);
            gl.drawArrays(gl.POINTS, 0, narrowMode ? 160 : 340);

            /* nebula + glows */
            gl.useProgram(pGlow);
            gl.bindBuffer(gl.ARRAY_BUFFER, bQuad);
            gl.enableVertexAttribArray(u.glow.aPos);
            gl.vertexAttribPointer(u.glow.aPos, 2, gl.FLOAT, false, 16, 0);
            gl.enableVertexAttribArray(u.glow.aUv);
            gl.vertexAttribPointer(u.glow.aUv, 2, gl.FLOAT, false, 16, 8);

            if (!narrowMode) {
                quad(2.6, 1.05, 1.35, 1.30, -3.6, [0.44, 0.24, 0.85], 0.95, 1.6, 0.75);
                quad(3.0, 1.2, -1.55, -0.15, -3.9, [0.30, 0.18, 0.66], 0.60, 1.7, -0.5);
            }
            quad(4.6, 2.1, 1.5, -0.35, -4.6, [0.22, 0.14, 0.54], 0.45, 1.7, -0.4);
            quad(3.0, 3.0, 0.1, 0.55, -2.6, [0.52, 0.30, 1.0], 0.55 + amp * 0.35, 2.2, 0);

            /* glow pool on the slab + light spill under the crystal */
            quad(2.05 + amp * 0.2, 0.55 + amp * 0.08, 0, -0.34, 0.05, [0.72, 0.46, 1.0], 1.25 + amp * 0.6, 2.1, -1.3);
            quad(0.60 + amp * 0.1, 0.42 + amp * 0.08, 0, -0.52, 0.02, [0.68, 0.42, 1.0], 0.75 + amp * 0.35, 2.4, 0);
            quad(0.62, 0.22, 0, -0.80, 0.04, [0.78, 0.52, 1.0], 0.55 + amp * 0.25, 2.0, 0);

            /* crystal: vertex pointing down, gently floating */
            var bob = Math.sin(t * 0.7) * 0.035;
            var sc = 0.85 + amp * 0.05;
            translate(t1, 0, 0.475 + bob, 0);
            rotY(t2, t * 0.22);
            mul(t3, t1, t2);
            rotX(t2, 0.14 + Math.sin(t * 0.23) * 0.05);
            mul(t1, t3, t2);
            scaleM(t2, sc, sc, sc);
            mul(model, t3, t2);
            mul(mvp, vp, model);

            /* glass body */
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.useProgram(pFace);
            gl.uniformMatrix4fv(u.face.mvp, false, mvp);
            gl.uniformMatrix4fv(u.face.model, false, model);
            gl.uniformMatrix3fv(u.face.n3, false, mat3of(n3, model));
            gl.uniform1f(u.face.amp, amp);
            gl.uniform3fv(u.face.base, BASE);
            gl.uniform3fv(u.face.edge, RIM);
            gl.bindBuffer(gl.ARRAY_BUFFER, bFaces);
            gl.enableVertexAttribArray(u.face.aPos);
            gl.vertexAttribPointer(u.face.aPos, 3, gl.FLOAT, false, 36, 0);
            gl.enableVertexAttribArray(u.face.aNor);
            gl.vertexAttribPointer(u.face.aNor, 3, gl.FLOAT, false, 36, 12);
            gl.enableVertexAttribArray(u.face.aBary);
            gl.vertexAttribPointer(u.face.aBary, 3, gl.FLOAT, false, 36, 24);
            gl.drawArrays(gl.TRIANGLES, 0, faceData.length / 9);

            /* glowing particles drifting inside the gem */
            translate(t1, 0, 0.475 + bob, 0);
            rotY(t2, t * 0.22);
            mul(t3, t1, t2);
            rotX(t2, 0.14 + Math.sin(t * 0.23) * 0.05);
            mul(t1, t3, t2);
            scaleM(t3, sc, sc, sc);
            mul(model, t1, t3);
            mul(mvp, vp, model);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            gl.useProgram(pLine);
            gl.uniformMatrix4fv(u.line.mvp, false, mvp);
            gl.uniformMatrix4fv(u.line.model, false, model);
            gl.uniform1f(u.line.time, t);
            gl.uniform1f(u.line.amp, amp);
            gl.uniform1f(u.line.disp, 0.05 + amp * 0.14);
            gl.uniform1f(u.line.size, 18.0 + amp * 8.0);
            gl.uniform3fv(u.line.color, CORE);
            gl.uniform1f(u.line.alpha, 0.55);
            gl.uniform1f(u.line.soft, 1.0);
            gl.bindBuffer(gl.ARRAY_BUFFER, bCore);
            gl.enableVertexAttribArray(u.line.aPos);
            gl.vertexAttribPointer(u.line.aPos, 3, gl.FLOAT, false, 16, 0);
            gl.enableVertexAttribArray(u.line.aSeed);
            gl.vertexAttribPointer(u.line.aSeed, 1, gl.FLOAT, false, 16, 12);
            gl.drawArrays(gl.POINTS, 0, narrowMode ? Math.min(coreCount, 46) : coreCount);

            /* bloom burning out through the shell */
            gl.useProgram(pGlow);
            gl.bindBuffer(gl.ARRAY_BUFFER, bQuad);
            gl.enableVertexAttribArray(u.glow.aPos);
            gl.vertexAttribPointer(u.glow.aPos, 2, gl.FLOAT, false, 16, 0);
            gl.enableVertexAttribArray(u.glow.aUv);
            gl.vertexAttribPointer(u.glow.aUv, 2, gl.FLOAT, false, 16, 8);
            quad(0.50 + amp * 0.06, 0.50 + amp * 0.06, 0, 0.40 + bob, 0.10, [0.90, 0.78, 1.0], 0.42 + amp * 0.25, 2.4, 0);
            quad(1.30 + amp * 0.12, 1.30 + amp * 0.12, 0, 0.40 + bob, 0.02, [0.64, 0.34, 1.0], 0.90 + amp * 0.30, 1.8, 0);

            gl.disable(gl.DEPTH_TEST);
            gl.depthMask(true);
        }

        function tick(now) {
            raf = 0;
            if (disposed || !visible || !inView) return;
            if (!t0) t0 = now;
            if (!playing && !reduced) {
                if (!drewStatic) { drewStatic = 1; var a0 = performance.now(); draw(now); drawMs = performance.now() - a0; }
                return;
            }
            if (narrowMode && now - lastDraw < 32) { raf = window.requestAnimationFrame(tick); return; }
            var dt = last ? now - last : 16;
            last = now; lastDraw = now;
            acc += dt; frames++;
            if (acc > 1000) { fps = frames * 1000 / acc; acc = 0; frames = 0; }
            var t0d = performance.now();
            draw(reduced ? t0 + 1200 : now);
            drawMs = drawMs * 0.85 + (performance.now() - t0d) * 0.15;
            if (!reduced) raf = window.requestAnimationFrame(tick);
        }
        function kick() {
            if (disposed || !visible || raf) return;
            raf = window.requestAnimationFrame(tick);
        }

        function onVis() {
            if (document.hidden) {
                if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
                if (timer) { window.clearTimeout(timer); timer = 0; }
            } else if (visible) {
                last = 0;
                kick();
            }
        }
        document.addEventListener('visibilitychange', onVis);
        if (window.IntersectionObserver) {
            io = new IntersectionObserver(function (es) {
                var e = es[0];
                inView = !!(e && e.isIntersecting);
                if (inView) { drewStatic = 0; kick(); }
                else if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
            }, { threshold: 0.01 });
            io.observe(canvas);
        }

        return {
            setAnalyser: function (a) { analyser = a || null; freq = null; },
            setPlaying: function (p) { playing = !!p; drewStatic = 0; if (visible) kick(); },
            show: function () { visible = true; sizeNow(); draw(t0 || 0); kick(); },
            hide: function () {
                visible = false;
                if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
                if (timer) { window.clearTimeout(timer); timer = 0; }
            },
            resize: function () { if (visible) { sizeNow(); draw(0); } },
            destroy: function () {
                disposed = true;
                visible = false;
                if (raf) window.cancelAnimationFrame(raf);
                if (timer) window.clearTimeout(timer);
                document.removeEventListener('visibilitychange', onVis);
                if (io) { io.disconnect(); io = null; }
                try { gl.getExtension('WEBGL_lose_context').loseContext(); } catch (e) {}
            },
            info: function () {
                return { amp: Math.round(amp * 100) / 100, fps: Math.round(fps), playing: playing, analyser: !!analyser, reduced: reduced, narrow: narrowMode, buffer: dim.w + 'x' + dim.h, drawMs: Math.round(drawMs * 100) / 100, inView: inView };
            }
        };
    }

    window.QuranViz = { create: create };
})();
