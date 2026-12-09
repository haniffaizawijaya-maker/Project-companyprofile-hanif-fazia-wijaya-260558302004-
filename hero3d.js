/* ==========================================================================
   AETHERON — Real-Time GPU Ping-Pong Fluid Advection + Organic Liquid Chrome Mask
   Inspired directly by landonorris.com interactive viscous fluid reveal:
   - Full-hero 2D WebGL Ping-Pong Fluid Advection + Curl-Noise Vorticity FBO
     (Universal RGBA8 UNSIGNED_BYTE for 100% GPU compatibility, zero 3D model)
   - Mouse movement ANYWHERE over the hero injects momentum-driven viscous
     fluid ribbons that curl, merge, split into droplets, and dissolve cleanly
   - Background layer: crisp organic pale-sage liquid blobs floating over the
     minimalist white topographic canvas & running AETHERON marquee
   - Portrait layer: exact same fluid field cuts razor-sharp organic liquid-blob
     windows across Hanif's head/face revealing his custom Liquid Chrome head
     (assets/portrait-chrome.png) while keeping original face/suit/shirt/tie intact
   - TAP TO LOCK: locks full Liquid Chrome head ON & inverts fluid ribbons so
     mouse sweeps carve organic windows showing Hanif's real face underneath
   - 100% synced with GSAP entrance animation, scroll zoom, monochrome & signature
   ========================================================================== */

(function initAetheronFluidLiquidChrome() {
  const hero = document.getElementById('hero');
  const bustTilt = document.getElementById('heroBustTilt');
  const frame = document.getElementById('chromePortraitFrame');
  const canvas = document.getElementById('heroFluidCanvas');
  const baseImg = document.getElementById('portraitBaseImg');
  if (!hero || !frame || !canvas) return;

  const lockBtn = document.getElementById('heroLockBtn');
  const statusChip = document.getElementById('chromeStatusChip');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
    powerPreference: 'high-performance'
  });

  if (!gl) {
    console.warn('AETHERON Fluid Chrome: WebGL unavailable, keeping clean original portrait.');
    return;
  }

  // Exact head geometry in native 1024x779 portrait coordinates (top-down UV)
  const HEAD_CX = 0.478;
  const HEAD_CY = 0.520;
  const HEAD_RX = 0.194;
  const HEAD_RY = 0.340;

  // Fluid ping-pong simulation resolution (silky smooth bilinear upscale, <0.15ms/frame)
  const SIM_W = window.innerWidth <= 960 ? 224 : 320;
  const SIM_H = window.innerWidth <= 960 ? 280 : 200;

  /* ------------------------------------------------------------------------
     Shared Fullscreen 2D Quad Vertex Shader
       v_uv    = Top-Down screen/image UV (0,0 top-left -> 1,1 bottom-right)
       v_fboUv = Bottom-Up WebGL FBO UV   (0,0 bottom-left -> 1,1 top-right)
     ------------------------------------------------------------------------ */
  const quadVS = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    varying vec2 v_fboUv;
    void main() {
      v_fboUv = a_pos * 0.5 + 0.5;
      v_uv = vec2(v_fboUv.x, 1.0 - v_fboUv.y);
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  /* ------------------------------------------------------------------------
     Pass 1: GPU Ping-Pong Fluid Advection + Curl Vorticity + Segment Splat
     Runs strictly in native WebGL Bottom-Up FBO UV space (v_fboUv) -> zero flip!
     Encoding in RGBA8:
       R = vx * 0.5 + (128/255)   [zero velocity exact at 128/255 -> zero drift!]
       G = vy * 0.5 + (128/255)
       B = viscous fluid density  [0..1]
       A = 1.0
     ------------------------------------------------------------------------ */
  const fluidStepFS = `
    precision highp float;

    varying vec2 v_fboUv;

    uniform sampler2D u_prevState;
    uniform vec2 u_texel;
    uniform float u_aspect;
    uniform float u_time;
    uniform float u_dtScale;
    uniform float u_splatActive;
    uniform vec2 u_splatPrev;
    uniform vec2 u_splatCurr;
    uniform vec2 u_splatVel;
    uniform float u_splatRadius;
    uniform float u_splatPower;

    const float VEL_ZERO = 128.0 / 255.0;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    // Divergence-free 2D curl-noise swirl field for organic Lando-style ribbons & eddies
    vec2 curlNoise(vec2 p) {
      float e = 0.08;
      float n1 = noise2(p + vec2(0.0, e));
      float n2 = noise2(p - vec2(0.0, e));
      float n3 = noise2(p + vec2(e, 0.0));
      float n4 = noise2(p - vec2(e, 0.0));
      return vec2((n1 - n2) / (2.0 * e), -(n3 - n4) / (2.0 * e));
    }

    float distToSegment(vec2 p, vec2 a, vec2 b, vec2 asp) {
      vec2 pa = (p - a) * asp;
      vec2 ba = (b - a) * asp;
      float baDot = dot(ba, ba);
      float h = baDot > 0.000001 ? clamp(dot(pa, ba) / baDot, 0.0, 1.0) : 0.0;
      return length(pa - ba * h);
    }

    void main() {
      vec2 asp = vec2(u_aspect, 1.0);
      vec4 cur = texture2D(u_prevState, v_fboUv);
      vec2 curVel = (cur.rg - VEL_ZERO) * 2.0;

      // Subtle organic curl swirl active wherever fluid exists (creates curving ribbons & droplets)
      vec2 curl = curlNoise(v_fboUv * asp * 3.4 + vec2(u_time * 0.26, -u_time * 0.20));
      vec2 advectVel = curVel * 0.0125 + curl * (0.0036 * smoothstep(0.02, 0.35, cur.b));
      vec2 prevUV = clamp(v_fboUv - advectVel * u_dtScale, vec2(0.001), vec2(0.999));

      // 5-tap smooth viscous cohesion kernel (creates glossy metaball merging & curved edges)
      vec4 sC = texture2D(u_prevState, prevUV);
      vec4 sL = texture2D(u_prevState, clamp(prevUV - vec2(u_texel.x, 0.0), 0.0, 1.0));
      vec4 sR = texture2D(u_prevState, clamp(prevUV + vec2(u_texel.x, 0.0), 0.0, 1.0));
      vec4 sU = texture2D(u_prevState, clamp(prevUV - vec2(0.0, u_texel.y), 0.0, 1.0));
      vec4 sD = texture2D(u_prevState, clamp(prevUV + vec2(0.0, u_texel.y), 0.0, 1.0));

      vec4 advected = sC * 0.62 + (sL + sR + sU + sD) * 0.095;

      vec2 vel = (advected.rg - VEL_ZERO) * 2.0;
      float density = advected.b;

      // Viscous velocity damping
      vel *= pow(0.94, u_dtScale);

      // Organic dissipation + subtle noise breakup so ribbons curl, pinch into droplets & vanish in ~1.8s
      float breakup = noise2(v_fboUv * asp * 6.5 + vec2(-u_time * 0.34, u_time * 0.26));
      float decaySub = (0.0072 + breakup * 0.0052) * u_dtScale;
      density = max(0.0, density * pow(0.981, u_dtScale) - decaySub);

      // Continuous velocity-stretched cursor splat injection
      if (u_splatActive > 0.5) {
        float segD = distToSegment(v_fboUv, u_splatPrev, u_splatCurr, asp);
        // Organic edge undulation so fresh ribbons never look like rigid geometric tubes
        float edgeN = noise2(v_fboUv * asp * 8.5 + vec2(u_time * 0.9, -u_time * 0.7));
        float warpedD = max(0.0, segD + (edgeN - 0.5) * u_splatRadius * 0.42);

        float splat = exp(-(warpedD * warpedD) / max(u_splatRadius * u_splatRadius * 0.42, 0.0004));
        density = clamp(max(density, splat * u_splatPower) + splat * 0.22 * u_splatPower, 0.0, 1.0);
        vel = mix(vel, clamp(u_splatVel, -1.0, 1.0), clamp(splat * 0.78, 0.0, 0.85));
      }

      // Snap tiny residual velocity cleanly to exact zero to prevent 8-bit drift
      if (length(vel) < 0.012) {
        vel = vec2(0.0);
      }

      vec2 encVel = clamp(vel * 0.5 + VEL_ZERO, 0.0, 1.0);
      gl_FragColor = vec4(encVel.x, encVel.y, clamp(density, 0.0, 1.0), 1.0);
    }
  `;

  /* ------------------------------------------------------------------------
     Pass 2: Full-Hero Display Composite
       - Background organic pale-sage fluid blobs over white canvas / marquee
       - Centered cutout portrait synced pixel-perfectly to .hero-bust-frame
       - Razor-sharp organic liquid-blob mask revealing user's Liquid Chrome head
         (assets/portrait-chrome.png) ONLY on hair, face, ears, jaw & neck
       - TAP TO LOCK cleanly locks Liquid Chrome & lets mouse carve face windows
     ------------------------------------------------------------------------ */
  const displayFS = `
    precision highp float;

    varying vec2 v_uv;
    varying vec2 v_fboUv;

    uniform sampler2D u_fluidTex;
    uniform sampler2D u_photoTex;
    uniform sampler2D u_chromeTex;
    uniform float u_photoReady;
    uniform float u_chromeReady;
    uniform vec2 u_fluidTexel;
    uniform vec4 u_portraitRect;   // (left, top, width, height) in normalized hero UV
    uniform float u_portraitOpacity;
    uniform float u_time;
    uniform float u_scrollGray;
    uniform float u_lockMix;       // 0 = Normal (face base -> chrome blobs), 1 = Locked (chrome base -> face blobs)
    uniform vec2 u_mouseHero;

    const float VEL_ZERO = 128.0 / 255.0;

    // Pixel-calibrated UV alignment from portrait-cutout.png to portrait-chrome.png
    vec2 mapChromeUV(vec2 uv) {
      return vec2(
        0.501 + (uv.x - 0.478) * 1.433,
        0.566 + (uv.y - 0.556) * 1.430
      );
    }

    // Smooth upsampled fluid field for silky anti-aliased crisp metaball edges at full DPR
    vec3 sampleFluidSmooth(vec2 uv) {
      vec2 t = u_fluidTexel * 0.75;
      vec3 c  = texture2D(u_fluidTex, uv).rgb;
      vec3 c1 = texture2D(u_fluidTex, clamp(uv + vec2( t.x,  t.y), 0.0, 1.0)).rgb;
      vec3 c2 = texture2D(u_fluidTex, clamp(uv + vec2(-t.x,  t.y), 0.0, 1.0)).rgb;
      vec3 c3 = texture2D(u_fluidTex, clamp(uv + vec2( t.x, -t.y), 0.0, 1.0)).rgb;
      vec3 c4 = texture2D(u_fluidTex, clamp(uv + vec2(-t.x, -t.y), 0.0, 1.0)).rgb;
      return c * 0.44 + (c1 + c2 + c3 + c4) * 0.14;
    }

    void main() {
      float scrollFade = 1.0 - smoothstep(0.06, 0.36, u_scrollGray);

      // 1. Sample shared full-hero GPU fluid field using native FBO UV (exact 1:1 BG + Face sync!)
      vec3 fluid = sampleFluidSmooth(v_fboUv);
      float density = fluid.b * scrollFade;
      vec2 fVelRaw = (fluid.rg - VEL_ZERO) * 2.0 * scrollFade;
      vec2 fVel = vec2(fVelRaw.x, -fVelRaw.y);

      // Crisp, silky organic liquid-blob silhouette (identical hard-yet-smooth Lando edge!)
      float blobMask = smoothstep(0.24, 0.275, density);

      // Background pale sage/stone liquid blob floating cleanly across white hero canvas
      vec3 bgBlobRGB = vec3(0.885, 0.900, 0.850);
      float bgAlpha = blobMask * 0.60;

      // 2. Evaluate centered cutout portrait synced 1:1 with GSAP .hero-bust-frame rect
      float pAlpha = 0.0;
      vec3 pRGB = vec3(0.0);

      if (u_photoReady > 0.5 && u_portraitRect.z > 0.001 && u_portraitRect.w > 0.001) {
        vec2 pUV = (v_uv - u_portraitRect.xy) / u_portraitRect.zw;

        if (pUV.x >= 0.0 && pUV.x <= 1.0 && pUV.y >= 0.0 && pUV.y <= 1.0) {
          vec4 orig = texture2D(u_photoTex, pUV);

          if (orig.a > 0.015) {
            pAlpha = orig.a * u_portraitOpacity;
            pRGB = orig.rgb;

            // Strict head & neck region bounds (hair, face, ears, jaw, neck — NEVER suit/shirt/tie!)
            vec2 headCenter = vec2(${HEAD_CX.toFixed(3)}, ${HEAD_CY.toFixed(3)});
            vec2 headRadii = vec2(${HEAD_RX.toFixed(3)}, ${HEAD_RY.toFixed(3)});
            float headDist = length((pUV - headCenter) / headRadii);
            float headBounds = 1.0 - smoothstep(0.95, 1.15, headDist);

            // Exact V-collar guard in native 1024x779 coords (y=0.740 down to apex at 0.483, 0.844)
            float vMaxHalfW = max(0.0, (0.844 - pUV.y) * 1.187);
            float collarMask = pUV.y < 0.740
              ? 1.0
              : (1.0 - smoothstep(vMaxHalfW - 0.010, vMaxHalfW + 0.008, abs(pUV.x - 0.483)))
                * (1.0 - smoothstep(0.834, 0.848, pUV.y));

            float headMask = headBounds * collarMask;

            // Normal mode (u_lockMix=0): mouse fluid ribbons cut crisp Liquid Chrome windows on real face
            // Locked mode (u_lockMix=1): head locked in Liquid Chrome; mouse fluid ribbons carve real face windows!
            float lockActive = u_lockMix * scrollFade;
            float chromeWindow = mix(blobMask, 1.0 - blobMask, lockActive);

            if (u_chromeReady > 0.5 && headMask > 0.004 && (chromeWindow > 0.003 || density > 0.16)) {
              // Subtle living liquid-mercury wave + fluid momentum ripple inside chrome
              float wX = sin(pUV.y * 22.0 + u_time * 2.2) * 0.0014;
              float wY = cos(pUV.x * 20.0 - u_time * 1.9) * 0.0014;
              vec2 chromeDisp = fVel * 0.009 + vec2(wX, wY) * max(blobMask, lockActive);

              vec2 chromeUV = mapChromeUV(pUV) + chromeDisp;

              if (chromeUV.x >= 0.0 && chromeUV.x <= 1.0 && chromeUV.y >= 0.0 && chromeUV.y <= 1.0) {
                vec4 chromeSample = texture2D(u_chromeTex, chromeUV);
                float chromeMask = clamp(chromeWindow * chromeSample.a * headMask, 0.0, 1.0);

                if (chromeMask > 0.003) {
                  // Luminance-derived mirror normals + fluid velocity tilt
                  float texel = 0.0035;
                  float lumL = dot(texture2D(u_chromeTex, clamp(chromeUV - vec2(texel, 0.0), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
                  float lumR = dot(texture2D(u_chromeTex, clamp(chromeUV + vec2(texel, 0.0), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
                  float lumD = dot(texture2D(u_chromeTex, clamp(chromeUV - vec2(0.0, texel), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));
                  float lumU = dot(texture2D(u_chromeTex, clamp(chromeUV + vec2(0.0, texel), 0.0, 1.0)).rgb, vec3(0.299, 0.587, 0.114));

                  vec3 normal = normalize(vec3(
                    (lumL - lumR) * 2.25 + fVel.x * 0.55 + wX * 95.0,
                    (lumD - lumU) * 2.25 + fVel.y * 0.55 + wY * 95.0,
                    1.0
                  ));

                  // Subtle micro-chromatic liquid mercury dispersion on motion crests
                  float dispAmt = 0.0012 * (0.35 + length(fVel) * 1.4);
                  float rCh = texture2D(u_chromeTex, clamp(chromeUV + normal.xy * dispAmt, 0.0, 1.0)).r;
                  float bCh = texture2D(u_chromeTex, clamp(chromeUV - normal.xy * dispAmt, 0.0, 1.0)).b;
                  vec3 baseChrome = vec3(rCh, chromeSample.g, bCh);

                  // Dynamic studio softbox specular reflections tracking live cursor
                  vec3 viewDir = vec3(0.0, 0.0, 1.0);
                  vec3 lightDir = normalize(vec3((u_mouseHero.x - v_uv.x) * 2.6, (v_uv.y - u_mouseHero.y) * 2.6, 0.72));
                  vec3 halfVec = normalize(lightDir + viewDir);

                  float specSharp = pow(max(dot(normal, halfVec), 0.0), 32.0) * 0.44;
                  float specSoft = pow(max(dot(normal, halfVec), 0.0), 6.5) * 0.14;
                  float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0) * 0.24;

                  vec3 reflDir = reflect(-viewDir, normal);
                  float band = smoothstep(-0.15, 0.68, sin(reflDir.x * 5.2 + reflDir.y * 3.6 + u_time * 0.8));
                  vec3 envReflect = mix(vec3(0.04, 0.05, 0.07), vec3(0.95, 0.97, 1.0), band) * 0.17;

                  vec3 liquidSilver = baseChrome * (0.94 + specSoft)
                    + envReflect
                    + vec3(0.96, 0.98, 1.0) * (specSharp + fresnel);

                  pRGB = mix(pRGB, clamp(liquidSilver, 0.0, 1.0), chromeMask);
                }

                // Ultra-crisp subtle silver liquid meniscus glint right along the organic cut edge
                float cutEdge = exp(-abs(density - 0.265) * 44.0) * chromeSample.a * headMask * smoothstep(0.05, 0.22, density);
                pRGB += vec3(0.94, 0.97, 1.0) * cutEdge * 0.24;
              }
            }

            // Smooth GSAP scroll-scrubbed monochrome tone (matches pinned signature reveal)
            float lum = dot(pRGB, vec3(0.299, 0.587, 0.114));
            vec3 mono = vec3(lum * 1.02);
            pRGB = mix(pRGB, mono, clamp(u_scrollGray, 0.0, 1.0));
          }
        }
      }

      // Exact Porter-Duff source-over composite: Portrait over Background Fluid Blobs
      float outA = pAlpha + bgAlpha * (1.0 - pAlpha);
      if (outA < 0.002) discard;

      vec3 outRGB = (pRGB * pAlpha + bgBlobRGB * bgAlpha * (1.0 - pAlpha)) / outA;
      gl_FragColor = vec4(clamp(outRGB, 0.0, 1.0), clamp(outA, 0.0, 1.0));
    }
  `;

  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('AETHERON Fluid GLSL compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function createProgram(vsSrc, fsSrc) {
    const vs = compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('AETHERON Fluid GLSL link error:', gl.getProgramInfoLog(prog));
      return null;
    }
    return { prog, vs, fs };
  }

  const fluidProgObj = createProgram(quadVS, fluidStepFS);
  const displayProgObj = createProgram(quadVS, displayFS);
  if (!fluidProgObj || !displayProgObj) return;

  const fluidProg = fluidProgObj.prog;
  const displayProg = displayProgObj.prog;

  // Fullscreen 2D quad buffer shared by both passes
  const quadBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );

  const fluidPosLoc = gl.getAttribLocation(fluidProg, 'a_pos');
  const displayPosLoc = gl.getAttribLocation(displayProg, 'a_pos');

  // Fluid pass uniforms
  const fLoc = {
    prevState: gl.getUniformLocation(fluidProg, 'u_prevState'),
    texel: gl.getUniformLocation(fluidProg, 'u_texel'),
    aspect: gl.getUniformLocation(fluidProg, 'u_aspect'),
    time: gl.getUniformLocation(fluidProg, 'u_time'),
    dtScale: gl.getUniformLocation(fluidProg, 'u_dtScale'),
    splatActive: gl.getUniformLocation(fluidProg, 'u_splatActive'),
    splatPrev: gl.getUniformLocation(fluidProg, 'u_splatPrev'),
    splatCurr: gl.getUniformLocation(fluidProg, 'u_splatCurr'),
    splatVel: gl.getUniformLocation(fluidProg, 'u_splatVel'),
    splatRadius: gl.getUniformLocation(fluidProg, 'u_splatRadius'),
    splatPower: gl.getUniformLocation(fluidProg, 'u_splatPower')
  };

  // Display pass uniforms
  const dLoc = {
    fluidTex: gl.getUniformLocation(displayProg, 'u_fluidTex'),
    photoTex: gl.getUniformLocation(displayProg, 'u_photoTex'),
    chromeTex: gl.getUniformLocation(displayProg, 'u_chromeTex'),
    photoReady: gl.getUniformLocation(displayProg, 'u_photoReady'),
    chromeReady: gl.getUniformLocation(displayProg, 'u_chromeReady'),
    fluidTexel: gl.getUniformLocation(displayProg, 'u_fluidTexel'),
    portraitRect: gl.getUniformLocation(displayProg, 'u_portraitRect'),
    portraitOpacity: gl.getUniformLocation(displayProg, 'u_portraitOpacity'),
    time: gl.getUniformLocation(displayProg, 'u_time'),
    scrollGray: gl.getUniformLocation(displayProg, 'u_scrollGray'),
    lockMix: gl.getUniformLocation(displayProg, 'u_lockMix'),
    mouseHero: gl.getUniformLocation(displayProg, 'u_mouseHero')
  };

  /* ------------------------------------------------------------------------
     Create Ping-Pong Fluid FBOs (Initialized to Zero Velocity [128, 128, 0, 255])
     ------------------------------------------------------------------------ */
  function createFluidTarget() {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const initPixels = new Uint8Array(SIM_W * SIM_H * 4);
    for (let i = 0; i < initPixels.length; i += 4) {
      initPixels[i] = 128;
      initPixels[i + 1] = 128;
      initPixels[i + 2] = 0;
      initPixels[i + 3] = 255;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SIM_W, SIM_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, initPixels);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      console.warn('AETHERON Fluid FBO incomplete:', status);
      return null;
    }
    return { tex, fbo };
  }

  let fluidA = createFluidTarget();
  let fluidB = createFluidTarget();
  if (!fluidA || !fluidB) return;

  /* ------------------------------------------------------------------------
     State Declarations (All Declared BEFORE Texture Upload -> Zero TDZ)
     ------------------------------------------------------------------------ */
  const photoTex = gl.createTexture();
  const chromeTex = gl.createTexture();
  let photoReady = false;
  let chromeReady = false;

  let canvasW = 0;
  let canvasH = 0;
  let heroAspect = 16 / 9;

  let mouseHeroX = 0.5;
  let mouseHeroY = 0.5;
  let smoothMouseX = 0.5;
  let smoothMouseY = 0.5;

  // Pending pointer splat queue (captures every mouse move cleanly for continuous ribbons)
  let hasLastPtr = false;
  let lastPtrX = 0.5;
  let lastPtrY = 0.5;
  const pendingSplats = [];

  let isLocked = false;
  let lockMix = 0;
  let targetLockMix = 0;
  let fluidWakeRemaining = 0; // seconds to keep sim running after last splat before sleeping

  let introTimeline = null;
  let pendingIntroWave = false;
  let isVisible = true;
  let rafId = null;
  let lastTs = performance.now();
  const startTs = lastTs;

  /* ------------------------------------------------------------------------
     Responsive Full-Hero Canvas Sizing & Portrait Rect Tracking
     ------------------------------------------------------------------------ */
  function resizeCanvas() {
    const rect = hero.getBoundingClientRect();
    const cssW = Math.max(1, rect.width);
    const cssH = Math.max(1, rect.height);
    heroAspect = cssW / cssH;
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth <= 960 ? 1.5 : 1.75);
    const w = Math.round(cssW * dpr);
    const h = Math.round(cssH * dpr);
    if (w === canvasW && h === canvasH) return;
    canvasW = w;
    canvasH = h;
    canvas.width = w;
    canvas.height = h;
  }
  resizeCanvas();

  let resizeObserver = null;
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(() => {
      resizeCanvas();
      if (photoReady) renderDisplayOnly();
    });
    resizeObserver.observe(hero);
    resizeObserver.observe(frame);
  }
  window.addEventListener('resize', resizeCanvas);

  /* ------------------------------------------------------------------------
     Pointer Splat Queue + Head Hit-Test + Tap-to-Lock Controls
     ------------------------------------------------------------------------ */
  const pushSplat = (x0, y0, x1, y1, radius, power, vxOverride, vyOverride) => {
    if (prefersReducedMotion) return;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx * heroAspect, dy);
    const vx = vxOverride !== undefined ? vxOverride : Math.max(-1, Math.min(1, dx * 24));
    const vy = vyOverride !== undefined ? vyOverride : Math.max(-1, Math.min(1, dy * 24));
    const autoRad = radius || Math.min(0.115, Math.max(0.056, 0.062 + dist * 0.42));
    pendingSplats.push({
      x0,
      y0,
      x1,
      y1,
      vx,
      vy,
      radius: autoRad,
      power: power !== undefined ? power : 1.0
    });
    if (pendingSplats.length > 6) {
      pendingSplats.shift();
    }
    fluidWakeRemaining = 5.5;
    ensureLoop();
  };

  const clientToHeroUV = (clientX, clientY) => {
    const rect = hero.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      u: (clientX - rect.left) / rect.width,
      v: (clientY - rect.top) / rect.height
    };
  };

  const clientToPortraitUV = (clientX, clientY) => {
    const rect = frame.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      u: (clientX - rect.left) / rect.width,
      v: (clientY - rect.top) / rect.height
    };
  };

  const isInsideHeadZone = (u, v) => {
    const dx = (u - HEAD_CX) / (HEAD_RX * 1.15);
    const dy = (v - HEAD_CY) / (HEAD_RY * 1.10);
    return dx * dx + dy * dy <= 1.0;
  };

  const syncUI = () => {
    frame.classList.toggle('is-chrome-locked', isLocked);
    hero.classList.toggle('is-chrome-locked', isLocked);
    hero.classList.toggle('is-chrome-active', isLocked || fluidWakeRemaining > 0.2);
    if (lockBtn) {
      lockBtn.setAttribute('aria-pressed', isLocked ? 'true' : 'false');
    }
    if (statusChip) {
      statusChip.textContent = isLocked ? 'LOCKED · TAP TO UNLOCK' : 'TAP TO LOCK';
    }
  };
  syncUI();

  const onPointerMove = (e) => {
    const hUV = clientToHeroUV(e.clientX, e.clientY);
    if (!hUV) return;

    mouseHeroX = Math.max(0, Math.min(1, hUV.u));
    mouseHeroY = Math.max(0, Math.min(1, hUV.v));

    if (e.pointerType === 'touch' && e.buttons === 0) return;

    if (!hasLastPtr) {
      lastPtrX = mouseHeroX;
      lastPtrY = mouseHeroY;
      hasLastPtr = true;
    }

    const moveDist = Math.hypot((mouseHeroX - lastPtrX) * heroAspect, mouseHeroY - lastPtrY);
    if (moveDist > 0.0025) {
      pushSplat(lastPtrX, lastPtrY, mouseHeroX, mouseHeroY);
      lastPtrX = mouseHeroX;
      lastPtrY = mouseHeroY;
    }

    const pUV = clientToPortraitUV(e.clientX, e.clientY);
    if (pUV && isInsideHeadZone(pUV.u, pUV.v)) {
      hero.style.cursor = 'pointer';
    } else {
      hero.style.cursor = '';
    }
  };

  const onPointerDown = (e) => {
    if (e.target && e.target.closest && e.target.closest('a, button, .hero-editorial-panel, .hero-right-rail')) {
      return;
    }

    const hUV = clientToHeroUV(e.clientX, e.clientY);
    const pUV = clientToPortraitUV(e.clientX, e.clientY);
    if (!hUV || !pUV) return;

    mouseHeroX = hUV.u;
    mouseHeroY = hUV.v;
    lastPtrX = hUV.u;
    lastPtrY = hUV.v;
    hasLastPtr = true;

    const canToggle = e.pointerType === 'touch'
      ? (pUV.u >= 0.1 && pUV.u <= 0.9 && pUV.v >= 0.06 && pUV.v <= 0.88)
      : isInsideHeadZone(pUV.u, pUV.v);

    if (canToggle) {
      isLocked = !isLocked;
      targetLockMix = isLocked ? 1.0 : 0.0;
      // Inject an organic fluid burst right at the tap point
      pushSplat(hUV.u - 0.015, hUV.v - 0.01, hUV.u + 0.015, hUV.v + 0.01, 0.095, 1.0);
      syncUI();
      ensureLoop();
    } else {
      pushSplat(hUV.u - 0.01, hUV.v, hUV.u + 0.01, hUV.v, 0.08, 0.95);
    }
  };

  const onPointerLeave = () => {
    hasLastPtr = false;
    hero.style.cursor = '';
  };

  hero.addEventListener('pointermove', onPointerMove, { passive: true });
  hero.addEventListener('pointerdown', onPointerDown);
  hero.addEventListener('pointerleave', onPointerLeave);

  if (lockBtn) {
    lockBtn.addEventListener('click', () => {
      isLocked = !isLocked;
      targetLockMix = isLocked ? 1.0 : 0.0;
      const fRect = frame.getBoundingClientRect();
      const hRect = hero.getBoundingClientRect();
      if (hRect.width > 0 && hRect.height > 0) {
        const cx = (fRect.left - hRect.left + fRect.width * HEAD_CX) / hRect.width;
        const cy = (fRect.top - hRect.top + fRect.height * HEAD_CY) / hRect.height;
        pushSplat(cx - 0.03, cy - 0.02, cx + 0.03, cy + 0.02, 0.095, 0.95);
      }
      fluidWakeRemaining = Math.max(fluidWakeRemaining, 3.0);
      syncUI();
      ensureLoop();
    });
  }

  /* ------------------------------------------------------------------------
     GSAP Entrance Fluid Ribbon Sweep (Demonstrates Live Lando Effect on Open!)
     ------------------------------------------------------------------------ */
  const playIntroWave = () => {
    if (prefersReducedMotion) return;
    if (!photoReady || !chromeReady) {
      pendingIntroWave = true;
      return;
    }
    pendingIntroWave = false;
    if (introTimeline) introTimeline.kill();

    const sweep = { t: 0 };
    let prevX = 0.34;
    let prevY = 0.56;

    const stepSweep = (p) => {
      const curX = 0.34 + p * 0.34;
      const curY = 0.56 - Math.sin(p * Math.PI) * 0.14 - p * 0.05;
      pushSplat(prevX, prevY, curX, curY, 0.068, 0.86);
      prevX = curX;
      prevY = curY;
    };

    if (typeof window.gsap !== 'undefined') {
      introTimeline = gsap.to(sweep, {
        t: 1,
        duration: 0.72,
        ease: 'power2.inOut',
        onUpdate: () => stepSweep(sweep.t)
      });
    } else {
      const t0 = performance.now();
      const dur = 720;
      const rafSweep = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        stepSweep(eased);
        if (p < 1) requestAnimationFrame(rafSweep);
      };
      requestAnimationFrame(rafSweep);
    }
  };

  window.__aetheronLiquidHero = {
    playIntroWave,
    requestRender: () => {
      if (!photoReady || !isVisible) return;
      if (rafId === null) {
        renderDisplayOnly();
      }
    }
  };

  /* ------------------------------------------------------------------------
     WebGL Pass Execution Helpers
     ------------------------------------------------------------------------ */
  function bindQuad(posLoc) {
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
  }

  function stepFluid(dtScale, elapsed, splat) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fluidB.fbo);
    gl.viewport(0, 0, SIM_W, SIM_H);
    gl.disable(gl.BLEND);

    gl.useProgram(fluidProg);
    bindQuad(fluidPosLoc);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fluidA.tex);
    gl.uniform1i(fLoc.prevState, 0);
    gl.uniform2f(fLoc.texel, 1 / SIM_W, 1 / SIM_H);
    gl.uniform1f(fLoc.aspect, heroAspect);
    gl.uniform1f(fLoc.time, elapsed);
    gl.uniform1f(fLoc.dtScale, dtScale);

    if (splat) {
      gl.uniform1f(fLoc.splatActive, 1.0);
      gl.uniform2f(fLoc.splatPrev, splat.x0, 1.0 - splat.y0);
      gl.uniform2f(fLoc.splatCurr, splat.x1, 1.0 - splat.y1);
      gl.uniform2f(fLoc.splatVel, splat.vx, -splat.vy);
      gl.uniform1f(fLoc.splatRadius, splat.radius);
      gl.uniform1f(fLoc.splatPower, splat.power);
    } else {
      gl.uniform1f(fLoc.splatActive, 0.0);
      gl.uniform2f(fLoc.splatPrev, 0.5, 0.5);
      gl.uniform2f(fLoc.splatCurr, 0.5, 0.5);
      gl.uniform2f(fLoc.splatVel, 0.0, 0.0);
      gl.uniform1f(fLoc.splatRadius, 0.07);
      gl.uniform1f(fLoc.splatPower, 0.0);
    }

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Swap ping-pong FBO targets
    const tmp = fluidA;
    fluidA = fluidB;
    fluidB = tmp;
  }

  function renderDisplay(elapsed) {
    resizeCanvas();

    const hRect = hero.getBoundingClientRect();
    const fRect = frame.getBoundingClientRect();
    let pLeft = 0;
    let pTop = 0;
    let pW = 0;
    let pH = 0;
    if (hRect.width > 0 && hRect.height > 0 && fRect.width > 0 && fRect.height > 0) {
      pLeft = (fRect.left - hRect.left) / hRect.width;
      pTop = (fRect.top - hRect.top) / hRect.height;
      pW = fRect.width / hRect.width;
      pH = fRect.height / hRect.height;
    }

    let pOpacity = 1.0;
    if (bustTilt) {
      const op = parseFloat(window.getComputedStyle(bustTilt).opacity);
      if (!Number.isNaN(op)) pOpacity = op;
    }

    const scrollProg = typeof window.__aetheronHeroScroll === 'number' ? window.__aetheronHeroScroll : 0;
    const scrollGray = Math.min(1, Math.max(0, (scrollProg - 0.06) / 0.44));

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvasW, canvasH);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(displayProg);
    bindQuad(displayPosLoc);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fluidA.tex);
    gl.uniform1i(dLoc.fluidTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, photoTex);
    gl.uniform1i(dLoc.photoTex, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, chromeTex);
    gl.uniform1i(dLoc.chromeTex, 2);

    gl.uniform1f(dLoc.photoReady, photoReady ? 1.0 : 0.0);
    gl.uniform1f(dLoc.chromeReady, chromeReady ? 1.0 : 0.0);
    gl.uniform2f(dLoc.fluidTexel, 1 / SIM_W, 1 / SIM_H);
    gl.uniform4f(dLoc.portraitRect, pLeft, pTop, pW, pH);
    gl.uniform1f(dLoc.portraitOpacity, pOpacity);
    gl.uniform1f(dLoc.time, elapsed);
    gl.uniform1f(dLoc.scrollGray, scrollGray);
    gl.uniform1f(dLoc.lockMix, lockMix);
    gl.uniform2f(dLoc.mouseHero, smoothMouseX, smoothMouseY);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function renderDisplayOnly() {
    const elapsed = prefersReducedMotion ? 0 : (performance.now() - startTs) * 0.001;
    renderDisplay(elapsed);
  }

  /* ------------------------------------------------------------------------
     Optimized 60fps Loop (Auto-Sleeps Cleanly When Fluid Dissolves to Idle)
     ------------------------------------------------------------------------ */
  function tick(now) {
    rafId = null;
    if (document.hidden || !isVisible) return;

    const dt = Math.min((now - lastTs) * 0.001, 0.05);
    lastTs = now;
    const dtScale = Math.max(0.25, dt * 60.0);
    const elapsed = prefersReducedMotion ? 0 : (now - startTs) * 0.001;

    // Smooth cursor damping for specular reflections
    const mDamp = 1 - Math.exp(-8.5 * dt);
    smoothMouseX += (mouseHeroX - smoothMouseX) * mDamp;
    smoothMouseY += (mouseHeroY - smoothMouseY) * mDamp;

    // Smooth lock transition
    const lockRate = targetLockMix > lockMix ? 5.8 : 4.6;
    lockMix += (targetLockMix - lockMix) * (1 - Math.exp(-lockRate * dt));
    if (Math.abs(targetLockMix - lockMix) < 0.002) {
      lockMix = targetLockMix;
    }

    // Advance GPU fluid simulation with queued splats (or pure curl advection + dissipation)
    if (pendingSplats.length > 0) {
      while (pendingSplats.length > 0) {
        const sp = pendingSplats.shift();
        stepFluid(dtScale / Math.max(1, pendingSplats.length + 1), elapsed, sp);
      }
    } else if (fluidWakeRemaining > 0) {
      stepFluid(dtScale, elapsed, null);
      fluidWakeRemaining = Math.max(0, fluidWakeRemaining - dt);
    }

    renderDisplay(elapsed);

    // Keep animating while fluid blobs are dissipating, locked chrome reflects live light, or GSAP entrance runs
    const bustEntering = bustTilt && parseFloat(window.getComputedStyle(bustTilt).opacity) < 0.99;
    const stillActive =
      pendingSplats.length > 0 ||
      fluidWakeRemaining > 0.001 ||
      isLocked ||
      Math.abs(targetLockMix - lockMix) > 0.002 ||
      bustEntering;

    if (stillActive) {
      rafId = requestAnimationFrame(tick);
    } else {
      syncUI();
    }
  }

  function ensureLoop() {
    if (rafId !== null || document.hidden || !isVisible || !photoReady) return;
    lastTs = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------------
     Upload Original Cutout Portrait + User's Custom Liquid Chrome Head
     (Supports BOTH live HTTP servers AND double-clicked file:// via CORS-safe
      portrait-data.js + ImageBitmap/DataURI fallback with zero HTTP overhead!)
     ------------------------------------------------------------------------ */
  const uploadTexture = (texObj, source) => {
    try {
      gl.bindTexture(gl.TEXTURE_2D, texObj);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      return true;
    } catch (err) {
      return false;
    }
  };

  // Safe 1x1 transparent placeholder for chromeTex prior to async load
  gl.bindTexture(gl.TEXTURE_2D, chromeTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));

  let localBundleStarted = false;

  const finishPhotoReady = () => {
    photoReady = true;
    hero.classList.add('has-liquid-webgl');
    window.__aetheronLiquidWebGLActive = true;
    resizeCanvas();
    renderDisplayOnly();
    if (pendingIntroWave && chromeReady) {
      playIntroWave();
    }
    ensureLoop();
  };

  const finishChromeReady = () => {
    chromeReady = true;
    if (photoReady) {
      renderDisplayOnly();
      if (pendingIntroWave) {
        playIntroWave();
      } else if (isLocked || fluidWakeRemaining > 0) {
        ensureLoop();
      }
    }
  };

  const decodeBase64Texture = (b64, onDecoded) => {
    const loadDataImg = () => {
      const img = new Image();
      img.onload = () => onDecoded(img);
      img.src = `data:image/png;base64,${b64}`;
    };

    try {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'image/png' });
      if (typeof window.createImageBitmap === 'function') {
        window.createImageBitmap(blob, { premultiplyAlpha: 'none' })
          .then((bmp) => onDecoded(bmp))
          .catch(() => {
            window.createImageBitmap(blob)
              .then((bmp) => onDecoded(bmp))
              .catch(loadDataImg);
          });
        return;
      }
    } catch (err) {
      // Fall back to DataURI HTMLImageElement below
    }
    loadDataImg();
  };

  const loadLocalPortraitBundle = () => {
    if (localBundleStarted) return;
    localBundleStarted = true;

    const consumeBundle = () => {
      const data = window.__AETHERON_PORTRAIT_DATA;
      if (!data) return;

      if (data.cutout) {
        decodeBase64Texture(data.cutout, (src) => {
          if (uploadTexture(photoTex, src)) {
            if (typeof src.close === 'function') src.close();
            finishPhotoReady();
          }
        });
      }
      if (data.chrome) {
        decodeBase64Texture(data.chrome, (src) => {
          if (uploadTexture(chromeTex, src)) {
            if (typeof src.close === 'function') src.close();
            finishChromeReady();
          }
        });
      }
    };

    if (window.__AETHERON_PORTRAIT_DATA) {
      consumeBundle();
      return;
    }

    const script = document.createElement('script');
    script.src = 'portrait-data.js';
    script.onload = consumeBundle;
    script.onerror = () => {
      console.warn('AETHERON Fluid Chrome: portrait-data.js missing for file:// fallback.');
    };
    document.head.appendChild(script);
  };

  const preferLocalBundle =
    window.location.protocol === 'file:' ||
    window.location.search.indexOf('localBundle=1') !== -1;

  if (preferLocalBundle) {
    loadLocalPortraitBundle();
  } else {
    const onPhotoLoaded = (imgEl) => {
      if (!imgEl || !imgEl.naturalWidth) return;
      if (uploadTexture(photoTex, imgEl)) {
        finishPhotoReady();
      } else {
        loadLocalPortraitBundle();
      }
    };

    if (baseImg && baseImg.complete && baseImg.naturalWidth > 0) {
      onPhotoLoaded(baseImg);
    } else {
      const photoLoader = new Image();
      photoLoader.decoding = 'async';
      photoLoader.onload = () => onPhotoLoaded(photoLoader);
      photoLoader.src = (baseImg && baseImg.getAttribute('src')) || 'assets/portrait-cutout.png';
    }

    const chromeLoader = new Image();
    chromeLoader.decoding = 'async';
    chromeLoader.onload = () => {
      if (uploadTexture(chromeTex, chromeLoader)) {
        finishChromeReady();
      } else {
        loadLocalPortraitBundle();
      }
    };
    chromeLoader.src = 'assets/portrait-chrome.png';
  }

  /* ------------------------------------------------------------------------
     Scroll Sync, Visibility Optimization & Clean Teardown
     ------------------------------------------------------------------------ */
  window.addEventListener('scroll', () => {
    if (!photoReady || !isVisible) return;
    if (rafId === null) {
      renderDisplayOnly();
    }
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVisible = entry.isIntersecting;
          if (!isVisible && rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          } else if (isVisible && photoReady) {
            renderDisplayOnly();
            ensureLoop();
          }
        });
      },
      { threshold: 0.01 }
    );
    io.observe(hero);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden && isVisible && photoReady) {
      renderDisplayOnly();
      ensureLoop();
    }
  });

  window.addEventListener('pagehide', () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    if (resizeObserver) resizeObserver.disconnect();
    if (introTimeline) introTimeline.kill();
    gl.deleteFramebuffer(fluidA.fbo);
    gl.deleteFramebuffer(fluidB.fbo);
    gl.deleteTexture(fluidA.tex);
    gl.deleteTexture(fluidB.tex);
    gl.deleteTexture(photoTex);
    gl.deleteTexture(chromeTex);
    gl.deleteBuffer(quadBuffer);
    gl.deleteProgram(fluidProg);
    gl.deleteProgram(displayProg);
    gl.deleteShader(fluidProgObj.vs);
    gl.deleteShader(fluidProgObj.fs);
    gl.deleteShader(displayProgObj.vs);
    gl.deleteShader(displayProgObj.fs);
  });
})();
