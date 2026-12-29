/** Plynny lakier w WebGL: tlo ekranu glownego i pierwszego otwarcia. Zatrzymuje sie, gdy go nie widac. */
import { useEffect, useRef } from "preact/hooks";
import { hexToRgb } from "../engine/color";
const V = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const F = `#version 300 es
precision highp float;out vec4 o;uniform vec2 r;uniform float t,sw;uniform vec3 k;uniform vec2 d;
float h(vec2 p){float a=0.,w=1.;vec2 q=p;for(int i=0;i<5;i++){q=mat2(.8,.6,-.6,.8)*q*1.55+vec2(1.7,-.9);a+=w*sin(q.x+sin(q.y*.9+t*.18+float(i)))*cos(q.y*.8-t*.11);w*=.5;}return a;}
float pole(vec2 p){vec2 z=vec2(h(p*.55+vec2(0.,t*.03)),h(p*.55+vec2(5.2,1.3)));return h(p*.6+z*.62);}
void main(){vec2 p=(gl_FragCoord.xy-.5*r)/min(r.x,r.y)*1.9;p+=d*.12;float e=.012;float a=pole(p),b=pole(p+vec2(e,0.)),c=pole(p+vec2(0.,e));
vec3 n=normalize(vec3((a-b)/e*.62,(a-c)/e*.62,1.35));vec3 L=normalize(vec3(-.45+d.x*.5,.75+d.y*.3,.8)),L2=normalize(vec3(.8,-.3,.55));vec3 H=normalize(L+vec3(0.,0.,1.)),H2=normalize(L2+vec3(0.,0.,1.));
float s=pow(max(dot(n,H),0.),92.)*1.05+pow(max(dot(n,H),0.),14.)*.13,s2=pow(max(dot(n,H2),0.),60.)*.32;float f=pow(1.-n.z,2.2);
vec3 baza=k*(.34+.86*max(dot(n,L),0.));vec3 niebo=mix(vec3(.98,.80,.84),vec3(1.),n.y*.5+.5);vec3 q=baza+f*k*1.5+s*niebo+s2*vec3(1.,.72,.78);q*=mix(.72,1.,smoothstep(-1.4,.9,p.y));
q=mix(q,vec3(1.),0.);float z=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);q+=(z-.5)*.016;o=vec4(q*sw,1.);}`;
export function Lakier({ kolor = "#7A1130", swiatlo = 1, klasa = "" }: { kolor?: string; swiatlo?: number; klasa?: string }) {
  const r = useRef<HTMLCanvasElement>(null), cel = useRef({ kolor, swiatlo }); cel.current = { kolor, swiatlo };
  useEffect(() => {
    const c = r.current!, g = c.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" }); if (!g) { c.style.background = kolor; return; }
    const sh = (t: number, s: string) => { const x = g.createShader(t)!; g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); return x; };
    const p = g.createProgram()!; g.attachShader(p, sh(g.VERTEX_SHADER, V)); g.attachShader(p, sh(g.FRAGMENT_SHADER, F)); g.linkProgram(p); g.useProgram(p); g.bindVertexArray(g.createVertexArray());
    const U = (n: string) => g.getUniformLocation(p, n), ur = U("r"), ut = U("t"), uk = U("k"), us = U("sw"), ud = U("d"), spokoj = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, widac = true, sw = cel.current.swiatlo, kol = hexToRgb(cel.current.kolor).map((v) => (v / 255) ** 1.25), px = 0, py = 0, tx = 0, ty = 0, ost = 0; const t0 = performance.now() - 14000;
    const rozm = () => { const s = 0.62 * Math.min(2, devicePixelRatio || 1); c.width = Math.max(2, c.clientWidth * s); c.height = Math.max(2, c.clientHeight * s); g.viewport(0, 0, c.width, c.height); };
    const klatka = (t: number) => { raf = 0; if (t - ost > 24 || spokoj) { ost = t; const k = hexToRgb(cel.current.kolor); kol = kol.map((v, i) => v + ((k[i] / 255) ** 1.25 - v) * (spokoj ? 1 : 0.06)); sw += (cel.current.swiatlo - sw) * (spokoj ? 1 : 0.035); px += (tx - px) * 0.06; py += (ty - py) * 0.06;
        g.uniform2f(ur, c.width, c.height); g.uniform1f(ut, spokoj ? 14 : (t - t0) / 1000); g.uniform3f(uk, kol[0], kol[1], kol[2]); g.uniform1f(us, sw); g.uniform2f(ud, px, py); g.drawArrays(g.TRIANGLES, 0, 3); } if (widac && !document.hidden && !spokoj) raf = requestAnimationFrame(klatka); };
    const rusz = () => { if (!raf && widac && !document.hidden) raf = requestAnimationFrame(klatka); };
    const ro = new ResizeObserver(() => { rozm(); rusz(); }); ro.observe(c); const io = new IntersectionObserver((e) => { widac = e[0].isIntersecting; rusz(); }); io.observe(c);
    const pal = (e: PointerEvent) => { const b = c.getBoundingClientRect(); tx = ((e.clientX - b.left) / b.width - 0.5) * 2; ty = -((e.clientY - b.top) / b.height - 0.5) * 2; }; addEventListener("pointermove", pal, { passive: true }); document.addEventListener("visibilitychange", rusz);
    const strata = (e: Event) => e.preventDefault(); c.addEventListener("webglcontextlost", strata); rozm(); rusz();
    return () => { cancelAnimationFrame(raf); widac = false; ro.disconnect(); io.disconnect(); removeEventListener("pointermove", pal); document.removeEventListener("visibilitychange", rusz); g.getExtension("WEBGL_lose_context")?.loseContext(); };
  }, []);
  return <canvas ref={r} class={"lakier " + klasa} aria-hidden="true" />;
}
