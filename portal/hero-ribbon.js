import { motionAllowed, motionChanges } from './page-motion.js';

(() => {
  'use strict';

  // WebGL 色带来自 MoMA 租户 2.5 动效合集的「色带悬停渐变」。
const vertexSource='attribute vec2 position; varying vec2 uv; void main(){uv=vec2(position.x*.5+.5,.5-position.y*.5); gl_Position=vec4(position,0.,1.);}';
const fragmentSource=`precision highp float;
varying vec2 uv;uniform float phase;uniform vec3 cursor;uniform float shift;
const float TAU=6.283185307;
const vec3 blue=vec3(.062,.302,.965);
const vec3 rose=vec3(.855,.268,.566);
const vec3 aqua=vec3(.095,.735,.935);
float ramp(float a,float b,float x){return smoothstep(a,b,x);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float bell(float x){return exp(-x*x);}
vec3 base(vec2 p,float t){
 vec3 c=vec3(1.);
 float b=exp(-dot((p-vec2(.40+.07*sin(t),-.11))*vec2(2.8,1.8),(p-vec2(.40+.07*sin(t),-.11))*vec2(2.8,1.8)));
 float v=bell((p.x-.80-.06*cos(t))*2.8)*bell((p.y-.50-.18*sin(t))*1.45);
 return c-vec3(.095,.047,.005)*b-vec3(.033,.068,.008)*v;
}
vec3 satin(vec2 p,float t,vec3 bg,float response){
 vec3 c=bg;
 for(int i=0;i<3;i++){
  float k=float(i),y=p.y;
  float cx=.60-shift+.092*k+(.37-.064*k)*sin((y*.85+.025*sin(t+k*.57))*1.68)+.028*sin(y*4.3+t+k*.8);
  float width=.096+.052*cos(y*2.45-.35+k*.47)+.014*cos(t-y*2.+k);
  float u=(p.x-cx)/width;
  u+=response*.035*sin(y*3.+k*.7);
  float inside=1.-ramp(.986,1.012,abs(u));
  float shadow=bell((u-1.035)*13.);
  c=mix(c,vec3(.51,.60,.91),shadow*.15);
  vec3 ink=mix(aqua,rose,ramp(.1,2.,k));
  ink=mix(ink,blue,.83*bell((u+.30-.18*sin(t-y*3.))*1.65));
  float silk=.255+.68*bell((u+.1)*1.50)+.12*bell((u-.84)*5.);
  float fine=.5+.5*cos(u*125.+10.*sin(y*2.)+3.*sin(u*5.3+y*4.-.3*cos(t)));
  silk+=.052*fine;
  vec3 sheet=mix(vec3(.98,.99,1.),ink,clamp(silk,0.,1.));
  sheet=mix(sheet,vec3(.92,.99,1.),.62*bell((u-.49-.13*sin(y*3.+t+k))*6.));
  sheet=mix(sheet,vec3(.96,1.,1.),.68*bell((abs(u)-.977)*65.));

  vec3 under=c;
  vec3 satinColor=mix(under,sheet,inside*(.80+.07*k));
  float mask=ramp(.50,.78,p.x)*(1.-ramp(.47,1.08,y));
  vec3 coating=mix(sheet,under,.18+.18*bell((u-.22)*2.5));
  coating=mix(coating,blue,.29*bell((u+.90)*21.));
  coating=mix(coating,vec3(1.),.92*bell((u+.953)*62.)+.46*bell((u-.81)*18.));
  coating=mix(coating,vec3(.83,.95,1.),response*.16*bell((u-.38)*2.4));
  c=mix(satinColor,mix(under,coating,inside*.93),mask);
 }
 return c;
}
void main(){
 vec2 p=uv; float t=phase*TAU;
 vec2 delta=p-cursor.xy;
 float response=cursor.z*exp(-dot(delta*vec2(3.7,1.75),delta*vec2(3.7,1.75)));
 // Both lobes deform the original wash and tint; the pointer has no visible outline.
 vec2 flowed=p+response*vec2(.065*cos(2.8*p.y+t),.085*sin(3.6*p.x-.4*t));
 vec3 bg=base(flowed,t);
 vec3 tint=mix(vec3(.75,.88,1.),vec3(.86,.82,1.),ramp(-.22,.22,delta.x+.1*sin(3.*p.y+t)));
 bg=mix(bg,tint,response*.45);
 vec3 c=satin(p,t,bg,response);
 float protect=(1.-ramp(.32,.53,p.x))*.60;
 c=mix(c,bg,protect);
 c=mix(c,vec3(1.),ramp(.93,1.04,p.y)*.30);
 // Device-pixel highlights inherit the underlying colour, even on a white surface.
 float fine=hash(floor(gl_FragCoord.xy));
 c=mix(c,vec3(1.),fine*fine*(.005+.013*response));
 gl_FragColor=vec4(c,1.);
}`;

  // “斜光缎面”来自租户 2.5 的 ribbon-lab。按原预览卡片取右侧画幅。
  const satinFragmentSource = `precision highp float;
varying vec2 uv;
uniform float phase;
uniform vec3 cursor;
const vec3 azure = vec3(.102, .416, 1.);
const vec3 rose = vec3(.82, .55, .75);
const vec3 ice = vec3(.35, .84, .98);
float bell(float x) { return exp(-x*x); }
void main() {
  vec2 p = vec2(mix(.38, 1., uv.x), uv.y);
  float t = phase * 6.283185307;
  vec2 point = vec2(mix(.38, 1., cursor.x), cursor.y);
  vec2 delta = (p - point) * vec2(3.1, 1.8);
  float wash = cursor.z * exp(-dot(delta, delta));
  vec3 bg = mix(vec3(.995, .999, 1.), vec3(.92, .94, 1.), smoothstep(.15, .92, p.x));
  bg = mix(bg, vec3(.82, .88, 1.), wash * .36);
  vec3 col = bg;
  for (int i = 0; i < 3; i++) {
    float k = float(i), x = p.x;
    float axis = .21 + .16*k + .41*sin(5.*x - .7 + .16*sin(t)) + .15*sin(9.*x + k*.7 + .17*cos(t));
    float u = (p.y - axis) / (.17 + .07*sin(4.*x + k + .16*cos(t)));
    float inside = 1. - smoothstep(.97, 1.02, abs(u));
    vec3 hue = mix(ice, rose, k*.5);
    hue = mix(hue, azure, .56*bell(u + .18));
    vec3 silk = mix(vec3(.97, .99, 1.), hue, .22 + .68*bell((u + .1)*1.7));
    silk = mix(silk, vec3(.96, .99, 1.), .72*bell((u - .43 - .16*sin(6.*x + t + k) - .045*wash)*7.));
    silk = mix(silk, vec3(1.), .6*bell((abs(u) - .94)*37.));
    col = mix(col, silk, inside*.81);
  }
  gl_FragColor = vec4(mix(bg, col, smoothstep(.29, .57, p.x)), 1.);
}`;

  function createWebGL(canvas, source) {
    const gl = canvas.getContext('webgl', {
      alpha: false, antialias: false, depth: false, stencil: false
    });
    if (!gl) return null;

    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    }

    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, source);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const phase = gl.getUniformLocation(program, 'phase');
    const cursor = gl.getUniformLocation(program, 'cursor');
    const offset = gl.getUniformLocation(program, 'shift');

    return (time, width, height, shift, pointer) => {
      resizeCanvas(canvas, width, height);
      gl.viewport(0, 0, width, height);
      gl.uniform1f(phase, time / 24);
      gl.uniform1f(offset, shift);
      gl.uniform3f(cursor, pointer.x, pointer.y, pointer.power);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  }

  function resizeCanvas(canvas, width, height) {
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
  }

  function createCanvasFallback(canvas) {
    const context = canvas.getContext('2d');
    if (!context) return null;
    const hues = [203, 225, 249];
    const rowCount = 32;
    const stripeCount = 48;

    return (time, width, height, shift, pointer) => {
      resizeCanvas(canvas, width, height);
      const phase = time * (2 * Math.PI / 24);
      const floor = context.createLinearGradient(0, height * .2, width, height * .7);
      floor.addColorStop(0, '#f5faff');
      floor.addColorStop(.58, '#eff2fe');
      floor.addColorStop(1, '#f3f4fd');
      context.fillStyle = floor;
      context.fillRect(0, 0, width, height);

      if (pointer.power > 0) {
        context.save();
        context.scale(width, height * .7);
        const wash = context.createRadialGradient(pointer.x, pointer.y / .7, 0, pointer.x, pointer.y / .7, .45);
        wash.addColorStop(0, 'rgba(188,201,255,' + pointer.power * .38 + ')');
        wash.addColorStop(1, 'rgba(199,218,255,0)');
        context.fillStyle = wash;
        context.fillRect(0, 0, 1, 1 / .7);
        context.restore();
      }

      hues.forEach((hue, band) => {
        const rows = Array.from({length: rowCount}, (_, row) => {
          const y = row / (rowCount - 1);
          const center = .60 - shift + .092 * band
            + (.37 - .064 * band) * Math.sin((y * .85 + .025 * Math.sin(phase + band * .57)) * 1.68)
            + .028 * Math.sin(y * 4.3 + phase + band * .8);
          const half = .096 + .052 * Math.cos(y * 2.45 - .35 + band * .47) + .014 * Math.cos(phase - y * 2 + band);
          const response = pointer.power * Math.exp(-((center - pointer.x) ** 2 * 14 + (y - pointer.y) ** 2 * 3));
          return { center: center - response * .035 * half * Math.sin(y * 3 + band * .7), half, y };
        });

        for (let stripe = 0; stripe < stripeCount; stripe++) {
          const offset = stripe / stripeCount * 2 - 1;
          const edge = Math.abs(offset);
          const sheen = 10 * Math.exp(-((offset - .47) ** 2) * 32);
          context.fillStyle = edge > .96 ? '#effaff' : 'hsla(' + hue + ',94%,' + (58 + 23 * edge + sheen) + '%,.80)';
          context.beginPath();
          rows.forEach(({center, half, y}, row) => {
            const x = (center + offset * half) * width;
            if (row === 0) context.moveTo(x, y * height);
            else context.lineTo(x, y * height);
          });
          for (let row = rows.length - 1; row >= 0; row--) {
            const {center, half, y} = rows[row];
            context.lineTo((center + (offset + 2 / stripeCount) * half) * width + .5, y * height);
          }
          context.closePath();
          context.fill();
        }
      });
    };
  }

  const stage = document.querySelector('[data-ribbon]');
  const satin = stage.dataset.ribbon === 'satin';
  const viewport = satin ? stage.querySelector('.satin-field') : stage;
  const form = satin ? stage.querySelector('#login-app') : null;
  const toggle = stage.querySelector('.ribbon-toggle');
  let canvas = stage.querySelector('.ribbon-canvas');
  let render;

  function useCanvasFallback() {
    if (satin) {
      canvas.hidden = true;
      render = null;
      return;
    }
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    canvas = replacement;
    render = createCanvasFallback(canvas);
  }

  try {
    render = createWebGL(canvas, satin ? satinFragmentSource : fragmentSource);
  } catch {
    // A canvas that already acquired a WebGL context needs replacing before switching to 2D.
  }
  if (!render) useCanvasFallback();
  if (!render) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: .58, y: .45, targetX: .58, targetY: .45, power: 0, target: 0 };
  let isOnScreen = true;
  let paused = false;
  let frame = 0;
  let lastTime = null;
  let time = 0;
  let width = 1;
  let height = 1;
  let shift = .08;

  function draw() {
    render?.(time, width, height, shift, pointer);
  }

  function resize() {
    const stageWidth = viewport.clientWidth;
    const stageHeight = viewport.clientHeight;
    if (!stageWidth || !stageHeight) return;
    const scale = Math.min(devicePixelRatio || 1, 1.8, Math.sqrt(1600000 / (stageWidth * stageHeight)));
    width = Math.round(stageWidth * scale);
    height = Math.round(stageHeight * scale);
    shift = .024 + .056 * Math.min(1, Math.max(0, (stageWidth - 600) / 520));
    draw();
  }

  function move(event) {
    if (paused || !motionAllowed() || form?.contains(document.activeElement) || !event.isPrimary ||
        (event.pointerType === 'touch' && !event.buttons)) return;
    const rect = viewport.getBoundingClientRect();
    if (event.clientY < rect.top || event.clientY > rect.bottom ||
        event.clientX < rect.left || event.clientX > rect.right) {
      leave();
      return;
    }
    pointer.targetX = (event.clientX - rect.left) / rect.width;
    pointer.targetY = (event.clientY - rect.top) / rect.height;
    if (pointer.power < .005) {
      pointer.x = pointer.targetX;
      pointer.y = pointer.targetY;
    }
    pointer.target = 1;
  }

  function leave() {
    pointer.target = 0;
  }

  function clearResponse() {
    leave();
    if (!pointer.power) return;
    pointer.power = 0;
    draw();
  }

  function tick(now) {
    const elapsed = lastTime === null ? 0 : Math.min(.12, (now - lastTime) / 1000);
    lastTime = now;
    time = (time + elapsed) % 24;
    const glide = 1 - Math.exp(-elapsed * 6);
    pointer.x += (pointer.targetX - pointer.x) * glide;
    pointer.y += (pointer.targetY - pointer.y) * glide;
    pointer.power += (pointer.target - pointer.power) * (1 - Math.exp(-elapsed * (pointer.target ? 4.8 : 3.8)));
    if (!pointer.target && pointer.power < .003) pointer.power = 0;
    draw();
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    lastTime = null;
    const effect = satin ? '斜光缎面' : '色带';
    const label = (paused ? '播放' : '暂停') + effect + '动效';
    toggle.hidden = reduced.matches || !render;
    toggle.dataset.paused = String(paused);
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    if (render && isOnScreen && !paused && motionAllowed() && !document.hidden &&
        !form?.contains(document.activeElement)) frame = requestAnimationFrame(tick);
  }

  stage.addEventListener('pointerenter', move);
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerdown', move);
  stage.addEventListener('pointerleave', leave);
  stage.addEventListener('pointercancel', leave);
  stage.addEventListener('pointerup', event => { if (event.pointerType === 'touch') leave(); });
  form?.addEventListener('focusin', () => {
    clearResponse();
    sync();
  });
  form?.addEventListener('focusout', () => requestAnimationFrame(sync));

  toggle.addEventListener('click', () => {
    paused = !paused;
    clearResponse();
    sync();
  });

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    useCanvasFallback();
    draw();
    sync();
  }, {once: true});

  new ResizeObserver(resize).observe(viewport);
  new IntersectionObserver(([entry]) => {
    isOnScreen = entry.isIntersecting;
    if (!isOnScreen) clearResponse();
    sync();
  }).observe(stage);
  document.addEventListener('visibilitychange', () => {
    clearResponse();
    sync();
  });
  motionChanges.addEventListener('change', () => {
    paused = false;
    clearResponse();
    sync();
  });

  resize();
  sync();
})();
