/* Audio-reactive crystal for the Quran player.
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
    function icosahedron(radius, subdiv) {
        var t = (1 + Math.sqrt(5)) / 2;
        var v = [
            [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
            [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
            [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]
        ];
        var f = [
            [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
            [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
            [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
            [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
        ];
        function norm(p) {
            var l = Math.sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]) || 1;
            return [p[0] / l * radius, p[1] / l * radius, p[2] / l * radius];
        }
        var i;
        for (i = 0; i < v.length; i++) v[i] = norm(v[i]);
        for (var s = 0; s < subdiv; s++) {
            var cache = {}, nf = [];
            var mid = function (a, b) {
                var key = a < b ? a + '_' + b : b + '_' + a;
                if (cache[key] !== undefined) return cache[key];
                var pa = v[a], pb = v[b];
                v.push(norm([(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2]));
                cache[key] = v.length - 1;
                return cache[key];
            };
            for (i = 0; i < f.length; i++) {
                var a = f[i][0], b = f[i][1], c = f[i][2];
                var ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
                nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
            }
            f = nf;
        }
        return { verts: v, faces: f };
    }

    function faceBuffer(geo) {
        var out = new Float32Array(geo.faces.length * 18);
        var k = 0;
        for (var i = 0; i < geo.faces.length; i++) {
            for (var j = 0; j < 3; j++) {
                var p = geo.verts[geo.faces[i][j]];
                out[k++] = p[0]; out[k++] = p[1]; out[k++] = p[2];
                out[k++] = p[0]; out[k++] = p[1]; out[k++] = p[2];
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

    function ringBuffer(radius, rings, segs) {
        var pts = [];
        for (var r = 0; r < rings; r++) {
            var tilt = (r / rings) * Math.PI;
            var ct = Math.cos(tilt), st = Math.sin(tilt);
            for (var s = 0; s < segs; s++) {
                var a0 = (s / segs) * Math.PI * 2, a1 = ((s + 1) / segs) * Math.PI * 2;
                for (var q = 0; q < 2; q++) {
                    var a = q ? a1 : a0;
                    var x = Math.cos(a) * radius, z = Math.sin(a) * radius;
                    pts.push(x, z * ct, z * st);
                }
            }
        }
        return new Float32Array(pts);
    }

    function starBuffer(count) {
        var out = new Float32Array(count * 4);
        for (var i = 0; i < count; i++) {
            var u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
            var r = 6 + Math.random() * 7;
            var s = Math.sqrt(1 - u * u);
            out[i * 4] = Math.cos(th) * s * r;
            out[i * 4 + 1] = u * r * 0.8;
            out[i * 4 + 2] = -7 - Math.abs(Math.sin(th) * s * r) * 4;
            out[i * 4 + 3] = Math.random();
        }
        return out;
    }

    /* ---------- shaders ---------- */
    var VS_WIRE =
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
        '    float n = sin(aPos.x * 3.1 + uTime * 1.7) * cos(aPos.y * 2.7 - uTime * 1.3) * sin(aPos.z * 3.5 + uTime * 0.9);' +
        '    vec3 dir = normalize(aPos + vec3(0.0001));' +
        '    p += dir * uDisp * (0.5 + 0.5 * n) * (0.35 + uAmp * 1.6);' +
        '  }' +
        '  vec4 wp = uModel * vec4(p, 1.0);' +
        '  gl_Position = uMVP * wp;' +
        '  gl_PointSize = uSize * (0.45 + 0.9 * aSeed);' +
        '  vFade = 0.4 + 0.6 * abs(sin(uTime * 0.7 + aSeed * 6.2831));' +
        '}';

    var FS_WIRE =
        'precision mediump float;' +
        'uniform vec3 uColor;' +
        'uniform float uAlpha;' +
        'uniform mediump float uAmp;' +
        'varying mediump float vFade;' +
        'void main(){' +
        '  float a = uAlpha * vFade * (0.6 + 1.1 * uAmp);' +
        '  gl_FragColor = vec4(uColor, a);' +
        '}';

    var VS_FACE =
        'attribute vec3 aPos;' +
        'attribute vec3 aNor;' +
        'uniform mat4 uMVP;' +
        'uniform mat4 uModel;' +
        'uniform mat3 uN3;' +
        'varying mediump vec3 vN;' +
        'varying mediump vec3 vV;' +
        'void main(){' +
        '  vec4 wp = uModel * vec4(aPos, 1.0);' +
        '  vN = uN3 * aNor;' +
        '  vV = -wp.xyz;' +
        '  gl_Position = uMVP * wp;' +
        '}';

    var FS_FACE =
        'precision mediump float;' +
        'varying mediump vec3 vN;' +
        'varying mediump vec3 vV;' +
        'uniform mediump float uAmp;' +
        'uniform vec3 uBase;' +
        'uniform vec3 uEdge;' +
        'void main(){' +
        '  vec3 n = normalize(vN);' +
        '  vec3 v = normalize(vV);' +
        '  float f = pow(1.0 - abs(dot(n, v)), 2.2);' +
        '  float e = smoothstep(0.20, 1.0, f);' +
        '  float l = max(0.0, dot(n, normalize(vec3(0.35, 0.75, 0.62))));' +
        '  float l2 = max(0.0, dot(n, normalize(vec3(-0.6, -0.3, 0.5))));' +
        '  vec3 c = mix(uBase, uEdge, e * 0.85);' +
        '  float a = 0.26 + e * 0.44 + l * 0.22 + uAmp * 0.10;' +
        '  gl_FragColor = vec4(c * (0.45 + 0.85 * l + 0.25 * l2 + 1.2 * e + uAmp * 0.9), a);' +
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
        'uniform vec3 uColor;' +
        'uniform float uIntensity;' +
        'void main(){' +
        '  float d = length(vUv - 0.5) * 2.0;' +
        '  float a = pow(max(0.0, 1.0 - d), 2.4);' +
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
        var opts = { alpha: true, antialias: true, premultipliedAlpha: false, depth: true, powerPreference: 'low-power' };
        var gl = null;
        try { gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts); } catch (e) { gl = null; }
        if (!gl) return null;

        var pWire = program(gl, VS_WIRE, FS_WIRE);
        var pFace = program(gl, VS_FACE, FS_FACE);
        var pGlow = program(gl, VS_GLOW, FS_GLOW);
        if (!pWire || !pFace || !pGlow) return null;

        var geo = icosahedron(1.0, 0);
        var faceData = faceBuffer(geo);
        var edgeData = edgeBuffer(geo);
        var coreData = ringBuffer(0.62, 9, 56);
        var coreSeed = new Float32Array(coreData.length / 3);
        for (var i = 0; i < coreSeed.length; i++) coreSeed[i] = Math.random();
        var starData = starBuffer(320);

        function buf(data) {
            var b = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, b);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
            return b;
        }
        var bFaces = buf(faceData);
        var bEdges = buf(edgeData);
        var bCore = buf(coreData);
        var bCoreSeed = buf(coreSeed);
        var bStars = buf(starData);
        var bQuad = buf(new Float32Array([-1, -1, 0, 0, 1, -1, 1, 0, -1, 1, 0, 1, 1, 1, 1, 1]));

        var u = {
            wire: {
                mvp: gl.getUniformLocation(pWire, 'uMVP'),
                model: gl.getUniformLocation(pWire, 'uModel'),
                time: gl.getUniformLocation(pWire, 'uTime'),
                amp: gl.getUniformLocation(pWire, 'uAmp'),
                disp: gl.getUniformLocation(pWire, 'uDisp'),
                size: gl.getUniformLocation(pWire, 'uSize'),
                color: gl.getUniformLocation(pWire, 'uColor'),
                alpha: gl.getUniformLocation(pWire, 'uAlpha'),
                aPos: gl.getAttribLocation(pWire, 'aPos'),
                aSeed: gl.getAttribLocation(pWire, 'aSeed')
            },
            face: {
                mvp: gl.getUniformLocation(pFace, 'uMVP'),
                model: gl.getUniformLocation(pFace, 'uModel'),
                n3: gl.getUniformLocation(pFace, 'uN3'),
                amp: gl.getUniformLocation(pFace, 'uAmp'),
                base: gl.getUniformLocation(pFace, 'uBase'),
                edge: gl.getUniformLocation(pFace, 'uEdge'),
                aPos: gl.getAttribLocation(pFace, 'aPos'),
                aNor: gl.getAttribLocation(pFace, 'aNor')
            },
            glow: {
                mvp: gl.getUniformLocation(pGlow, 'uMVP'),
                color: gl.getUniformLocation(pGlow, 'uColor'),
                intensity: gl.getUniformLocation(pGlow, 'uIntensity'),
                aPos: gl.getAttribLocation(pGlow, 'aPos'),
                aUv: gl.getAttribLocation(pGlow, 'aUv')
            }
        };

        var proj = new Float32Array(16), view = new Float32Array(16), vp = new Float32Array(16),
            mvp = new Float32Array(16), model = new Float32Array(16),
            t1 = new Float32Array(16), t2 = new Float32Array(16), t3 = new Float32Array(16),
            n3 = new Float32Array(9);

        var analyser = null, timeData = null, freqData = null;
        var amp = 0, low = 0, high = 0;
        var t0 = 0, raf = 0, timer = 0, visible = true, reduced = false, playing = false, disposed = false;
        var last = 0, acc = 0, frames = 0, fps = 60;

        var VIOLET = [0.62, 0.45, 1.0];
        var LIGHT = [0.86, 0.80, 1.0];
        var BASE = [0.38, 0.23, 0.80];

        function sizeNow() {
            var rect = canvas.getBoundingClientRect();
            var dpr = Math.min(window.devicePixelRatio || 1, rect.width < 560 ? 1.6 : 2);
            var w = Math.max(1, Math.round(rect.width * dpr));
            var h = Math.max(1, Math.round(rect.height * dpr));
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            gl.viewport(0, 0, w, h);
            return { w: rect.width, h: rect.height, aspect: rect.width / Math.max(1, rect.height) };
        }

        function sample(now) {
            var target = 0.12, tl = 0.12, th = 0.06;
            if (analyser && playing && timeData) {
                analyser.getByteTimeDomainData(timeData);
                var sum = 0;
                for (var i = 0; i < timeData.length; i++) {
                    var d = (timeData[i] - 128) / 128;
                    sum += d * d;
                }
                target = Math.sqrt(sum / timeData.length) * 3.2;
                analyser.getByteFrequencyData(freqData);
                var n = freqData.length, lb = 0, hb = 0, i2;
                var lo = Math.max(1, Math.floor(n * 0.18)), hi = Math.floor(n * 0.45), hi2 = Math.floor(n * 0.9);
                for (i2 = 1; i2 < lo; i2++) lb += freqData[i2];
                for (i2 = hi; i2 < hi2; i2++) hb += freqData[i2];
                tl = lb / (lo - 1) / 255;
                th = hb / Math.max(1, hi2 - hi) / 255;
            } else {
                var s = now / 1000;
                target = 0.13 + 0.05 * Math.sin(s * 0.9) + 0.03 * Math.sin(s * 2.3);
                tl = 0.12 + 0.04 * Math.sin(s * 0.6);
                th = 0.08 + 0.03 * Math.sin(s * 1.7 + 1.0);
            }
            amp += (Math.min(1, Math.max(0, target)) - amp) * 0.18;
            low += (Math.min(1, Math.max(0, tl)) - low) * 0.12;
            high += (Math.min(1, Math.max(0, th)) - high) * 0.12;
        }

        function draw(now) {
            var dim = sizeNow();
            if (dim.w < 4 || dim.h < 4) return;
            sample(now);
            var t = (now - t0) / 1000;
            var aspect = dim.aspect;

            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.enable(gl.BLEND);
            gl.disable(gl.DEPTH_TEST);
            gl.depthMask(false);

            perspective(proj, 0.78, aspect, 0.1, 40);
            translate(view, 0, 0, -5.4);
            mul(vp, proj, view);

            /* stars */
            gl.useProgram(pWire);
            gl.uniformMatrix4fv(u.wire.mvp, false, vp);
            gl.uniformMatrix4fv(u.wire.model, false, ident(t1));
            gl.uniform1f(u.wire.time, t);
            gl.uniform1f(u.wire.amp, amp * 0.5);
            gl.uniform1f(u.wire.disp, 0);
            gl.uniform1f(u.wire.size, 2.8);
            gl.uniform3fv(u.wire.color, [0.82, 0.78, 1.0]);
            gl.uniform1f(u.wire.alpha, 0.85);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            gl.bindBuffer(gl.ARRAY_BUFFER, bStars);
            gl.enableVertexAttribArray(u.wire.aPos);
            gl.vertexAttribPointer(u.wire.aPos, 3, gl.FLOAT, false, 16, 0);
            gl.enableVertexAttribArray(u.wire.aSeed);
            gl.vertexAttribPointer(u.wire.aSeed, 1, gl.FLOAT, false, 16, 12);
            gl.drawArrays(gl.POINTS, 0, 320);

            /* glow quads */
            gl.useProgram(pGlow);
            gl.bindBuffer(gl.ARRAY_BUFFER, bQuad);
            gl.enableVertexAttribArray(u.glow.aPos);
            gl.vertexAttribPointer(u.glow.aPos, 2, gl.FLOAT, false, 16, 0);
            gl.enableVertexAttribArray(u.glow.aUv);
            gl.vertexAttribPointer(u.glow.aUv, 2, gl.FLOAT, false, 16, 8);

            /* ground pool */
            scaleM(t1, 2.4, 0.95, 1);
            rotX(t2, -Math.PI / 2.2);
            mul(t3, t1, t2);
            translate(t1, 0, -0.72, 0);
            mul(model, t1, t3);
            mul(mvp, vp, model);
            gl.uniformMatrix4fv(u.glow.mvp, false, mvp);
            gl.uniform3fv(u.glow.color, VIOLET);
            gl.uniform1f(u.glow.intensity, 0.34 + amp * 0.5);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

            /* halo behind the crystal */
            scaleM(t1, 1.9 + amp * 0.4, 1.9 + amp * 0.4, 1);
            translate(t2, 0, 0.30, -0.8);
            mul(model, t2, t1);
            mul(mvp, vp, model);
            gl.uniformMatrix4fv(u.glow.mvp, false, mvp);
            gl.uniform3fv(u.glow.color, [0.55, 0.35, 1.0]);
            gl.uniform1f(u.glow.intensity, 0.55 + amp * 0.55);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

            /* bright bloom on the core itself */
            scaleM(t1, 0.62 + amp * 0.3, 0.62 + amp * 0.3, 1);
            translate(t2, 0, 0.30, 0.05);
            mul(model, t2, t1);
            mul(mvp, vp, model);
            gl.uniformMatrix4fv(u.glow.mvp, false, mvp);
            gl.uniform3fv(u.glow.color, [0.80, 0.58, 1.0]);
            gl.uniform1f(u.glow.intensity, 1.20 + amp * 0.8);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

            /* crystal model matrix */
            var sc = 1.00 + amp * 0.10;
            translate(t1, 0, 0.30, 0);
            rotY(t2, t * 0.22);
            mul(model, t1, t2);
            rotX(t2, 0.30 + Math.sin(t * 0.23) * 0.10);
            mul(t3, model, t2);
            scaleM(t1, sc, sc, sc);
            mul(model, t3, t1);
            mul(mvp, vp, model);

            /* crystal body */
            gl.enable(gl.DEPTH_TEST);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.useProgram(pFace);
            gl.uniformMatrix4fv(u.face.mvp, false, mvp);
            gl.uniformMatrix4fv(u.face.model, false, model);
            gl.uniformMatrix3fv(u.face.n3, false, mat3of(n3, model));
            gl.uniform1f(u.face.amp, amp);
            gl.uniform3fv(u.face.base, BASE);
            gl.uniform3fv(u.face.edge, LIGHT);
            gl.bindBuffer(gl.ARRAY_BUFFER, bFaces);
            gl.enableVertexAttribArray(u.face.aPos);
            gl.vertexAttribPointer(u.face.aPos, 3, gl.FLOAT, false, 24, 0);
            gl.enableVertexAttribArray(u.face.aNor);
            gl.vertexAttribPointer(u.face.aNor, 3, gl.FLOAT, false, 24, 12);
            gl.drawArrays(gl.TRIANGLES, 0, faceData.length / 6);

            /* crystal edges */
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            gl.useProgram(pWire);
            gl.uniformMatrix4fv(u.wire.mvp, false, mvp);
            gl.uniformMatrix4fv(u.wire.model, false, model);
            gl.uniform1f(u.wire.time, t);
            gl.uniform1f(u.wire.amp, amp);
            gl.uniform1f(u.wire.disp, 0);
            gl.uniform1f(u.wire.size, 1);
            gl.uniform3fv(u.wire.color, [0.88, 0.76, 1.0]);
            gl.uniform1f(u.wire.alpha, 0.9);
            gl.bindBuffer(gl.ARRAY_BUFFER, bEdges);
            gl.enableVertexAttribArray(u.wire.aPos);
            gl.vertexAttribPointer(u.wire.aPos, 3, gl.FLOAT, false, 12, 0);
            gl.disableVertexAttribArray(u.wire.aSeed);
            gl.vertexAttrib1f(u.wire.aSeed, 0.5);
            gl.drawArrays(gl.LINES, 0, edgeData.length / 3);

            /* glowing core */
            translate(t1, 0, 0.30, 0);
            rotY(t2, -t * 0.55);
            mul(model, t1, t2);
            rotX(t2, t * 0.31 + 0.4);
            mul(t3, model, t2);
            var cs = 0.80 + amp * 0.55;
            scaleM(t1, cs, cs, cs);
            mul(model, t3, t1);
            mul(mvp, vp, model);
            gl.uniformMatrix4fv(u.wire.mvp, false, mvp);
            gl.uniformMatrix4fv(u.wire.model, false, model);
            gl.uniform1f(u.wire.disp, 0.10 + amp * 0.24);
            gl.uniform1f(u.wire.amp, amp);
            gl.uniform3fv(u.wire.color, [0.86, 0.62, 1.0]);
            gl.uniform1f(u.wire.alpha, 0.85);
            gl.bindBuffer(gl.ARRAY_BUFFER, bCore);
            gl.enableVertexAttribArray(u.wire.aPos);
            gl.vertexAttribPointer(u.wire.aPos, 3, gl.FLOAT, false, 12, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, bCoreSeed);
            gl.enableVertexAttribArray(u.wire.aSeed);
            gl.vertexAttribPointer(u.wire.aSeed, 1, gl.FLOAT, false, 4, 0);
            gl.drawArrays(gl.LINES, 0, coreData.length / 3);

            gl.disable(gl.DEPTH_TEST);
            gl.depthMask(true);
        }

        function tick(now) {
            raf = 0;
            if (disposed || !visible) return;
            if (!t0) t0 = now;
            var dt = last ? now - last : 16;
            last = now;
            acc += dt; frames++;
            if (acc > 1000) { fps = frames * 1000 / acc; acc = 0; frames = 0; }
            draw(reduced ? t0 + 1200 : now);
            if (!reduced) {
                var slow = !playing || fps < 45;
                if (slow) timer = window.setTimeout(function () { raf = 0; kick(); }, 33);
                else raf = window.requestAnimationFrame(tick);
            }
        }

        function kick() {
            if (disposed || !visible || reduced) return;
            if (!raf && !timer) raf = window.requestAnimationFrame(tick);
        }
        function paint() {
            if (disposed) return;
            if (!t0) t0 = performance.now();
            draw(reduced ? t0 + 1200 : performance.now());
        }

        var onVis = function () {
            visible = !document.hidden;
            if (visible) { last = 0; timer = 0; kick(); }
            else if (timer) { window.clearTimeout(timer); timer = 0; }
        };
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('resize', function () { paint(); kick(); });

        var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
        if (mq) {
            reduced = mq.matches;
            var onMq = function (e) {
                reduced = e.matches;
                if (timer) { window.clearTimeout(timer); timer = 0; }
                if (!reduced) kick(); else paint();
            };
            if (mq.addEventListener) mq.addEventListener('change', onMq);
            else if (mq.addListener) mq.addListener(onMq);
        }

        var viz = {
            setAnalyser: function (an) {
                analyser = an || null;
                if (an) {
                    timeData = new Uint8Array(an.fftSize);
                    freqData = new Uint8Array(an.frequencyBinCount);
                } else {
                    timeData = null; freqData = null;
                }
            },
            setPlaying: function (on) { playing = !!on; if (playing) kick(); },
            show: function () { visible = !document.hidden; last = 0; paint(); kick(); },
            hide: function () {
                visible = false;
                if (timer) { window.clearTimeout(timer); timer = 0; }
            },
            resize: function () { paint(); kick(); },
            destroy: function () {
                disposed = true;
                if (raf) window.cancelAnimationFrame(raf);
                if (timer) window.clearTimeout(timer);
                raf = 0; timer = 0;
                document.removeEventListener('visibilitychange', onVis);
            },
            info: function () { return { fps: Math.round(fps), amp: Math.round(amp * 100) / 100 }; }
        };

        paint();
        kick();
        return viz;
    }

    window.QuranViz = { create: create };
})();
