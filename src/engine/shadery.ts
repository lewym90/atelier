/** Programy karty graficznej. Wspolrzedne: piksele klatki, poczatek w lewym gornym rogu. */
const G = `#version 300 es
precision highp float;precision highp int;`;
export const WIERZCH_PELNY = `${G}
out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

/** Siatka 3D twarzy: kazdy piksel wie, w ktorym miejscu twarzy lezy, takze po obrocie glowy. */
export const WIERZCH_SIATKI = `${G}
layout(location=0) in vec2 aPoz;layout(location=1) in vec3 aTw;layout(location=2) in float aKat;uniform vec2 uWym;out vec3 vTw;out float vKat;
void main(){vTw=aTw;vKat=aKat;gl_Position=vec4(aPoz/uWym*2.-1.,0.,1.);}`;
export const SKORA = `${G}
in vec3 vTw;in float vKat;uniform int uRoz;out vec4 o;
float odc(vec2 p,vec2 a,vec2 b,out float t){vec2 d=b-a;t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*t);}
float plama(vec2 p,vec2 s,vec2 r,float k){vec2 d=p-s;float c=cos(k),n=sin(k);vec2 q=vec2(d.x*c+d.y*n,-d.x*n+d.y*c)/r;return exp(-dot(q,q)*1.15);}
void main(){
  vec2 p=vec2(abs(vTw.x),vTw.y);float t,bok=smoothstep(.22,.6,vKat);
  float roz;
  if(uRoz==0)roz=plama(p,vec2(4.6,-.4),vec2(2.4,1.6),.42);
  else if(uRoz==1)roz=max(plama(p,vec2(5.3,.25),vec2(2.6,1.2),.55),.55*plama(p,vec2(4.5,-.45),vec2(1.7,1.),.5));
  else roz=max(plama(p,vec2(4.2,.35),vec2(2.6,1.05),.12),.62*exp(-pow((p.y-.75)/.85,2.))*(1.-smoothstep(2.2,4.2,p.x)));
  if(uRoz!=2)roz*=smoothstep(1.7,3.1,p.x);
  roz*=1.-smoothstep(1.25,2.3,p.y);
  // pod koscia policzkowa: gora miekka, koniec na wysokosci zrenicy
  float d=odc(p,vec2(7.1,-.25),vec2(4.35,-2.15),t);
  float br=exp(-pow(d/mix(1.05,.72,t),2.))*(1.-.62*t)*.95;
  d=odc(p,vec2(6.9,-4.3),vec2(4.6,-7.4),t);br=max(br,.5*exp(-pow(d/.95,2.)));
  d=odc(p,vec2(6.95,5.2),vec2(4.9,7.6),t);br=max(br,.62*exp(-pow(d/1.25,2.)));
  float nos=exp(-pow((p.x-1.28)/.34,2.))*smoothstep(-.3,.7,p.y)*(1.-smoothstep(2.4,3.7,p.y));br=max(br,.3*nos);
  d=odc(p,vec2(6.35,1.35),vec2(4.35,.72),t);
  float bl=exp(-pow(d/.62,2.));
  bl=max(bl,.62*exp(-pow(p.x/.3,2.))*smoothstep(-.5,.5,p.y)*(1.-smoothstep(2.6,3.6,p.y)));
  bl=max(bl,.5*plama(p,vec2(0.,-3.02),vec2(.55,.24),0.));
  float sk=1.-smoothstep(.76,.95,length(vec2(p.x/8.1,(vTw.y+.55)/9.2)));
  br*=1.-smoothstep(.8,.95,length(vec2(p.x/8.1,(vTw.y+.55)/9.2)))*.9*step(0.,p.y);br*=smoothstep(.0,.12,1.-length(vec2(p.x/8.1,(vTw.y+.55)/9.2))+.03);
  o=vec4(roz*bok,br*mix(.55,1.,bok),bl*bok,sk*smoothstep(.02,.22,vKat));
}`;

const KSZTALTY = `
uniform sampler2D uPkt;uniform vec2 uWym;uniform float uIod;
vec2 P(int r,int i){return texelFetch(uPkt,ivec2(i,r),0).xy;}
float odcinek(vec2 p,vec2 a,vec2 b,out float t){vec2 d=b-a;t=clamp(dot(p-a,d)/max(dot(d,d),1e-6),0.,1.);return length(p-a-d*t);}
// odleglosc od zamknietego obrysu, dodatnia w srodku
float obrys(vec2 p,int r,int n){float m=1e9;bool w=false;vec2 a=P(r,n-1);for(int i=0;i<n;i++){vec2 b=P(r,i);float t;m=min(m,odcinek(p,a,b,t));if((b.y>p.y)!=(a.y>p.y)&&p.x<(a.x-b.x)*(p.y-b.y)/(a.y-b.y)+b.x)w=!w;a=b;}return w?m:-m;}`;
/** R krycie pomadki, G konturowka, B polozenie w poprzek wargi (0 brzeg, 1 linia ust), A dolna warga. */
export const USTA = `${G}
in vec2 vUv;${KSZTALTY}uniform int uNz,uNw;uniform float uOtw,uPow,uPolU;uniform vec2 uSr,uDol,uOsU;out vec4 o;
void main(){
  vec2 p=vUv*uWym;float z=obrys(p,0,uNz),w=obrys(p,1,uNw);
  // powiekszenie ust poza kontur: najwiecej na srodku, w kacikach nic
  if(uPow>0.)z+=uPow*.021*uIod*(1.-smoothstep(.42,.95,abs(dot(p-uSr,uOsU))/uPolU));
  float mi=max(.0095*uIod,.8),kr=smoothstep(-mi*.7,mi,z);
  if(uOtw>.012)kr*=1.-smoothstep(-mi*.9,mi*.6,w)*smoothstep(.012,.035,uOtw);
  float dz=max(z,0.),dw=max(-w,0.);
  float kon=(1.-smoothstep(.012,.062,dz/uIod));
  o=vec4(kr,kr*kon,clamp(dz/max(dz+dw,1e-3),0.,1.),dot(p-uSr,uDol)>0.?1.:0.);
}`;
/** Oko: 1 = cien, kacik zewnetrzny, blysk, kreska; 2 = (rzesy dokladane osobno), wlasne rzesy, brew, otwor oka. */
export const OKO = `${G}
in vec2 vUv;${KSZTALTY}uniform int uK,uCien;uniform vec2 uOs,uGora;uniform float uDl,uWysC,uKacik;
layout(location=0) out vec4 o1;layout(location=1) out vec4 o2;
void main(){
  vec2 p=vUv*uWym;const int N=28;
  float m=1e9,u=0.;vec2 q=vec2(0.);vec2 a=P(2+uK,0);
  for(int i=1;i<N;i++){vec2 b=P(2+uK,i);float t;float d=odcinek(p,a,b,t);if(d<m){m=d;u=(float(i-1)+t)/float(N-1);q=mix(a,b,t);}a=b;}
  float md=1e9,ud=0.;a=P(4+uK,0);for(int i=1;i<N;i++){vec2 b=P(4+uK,i);float t;float d=odcinek(p,a,b,t);if(d<md){md=d;ud=(float(i-1)+t)/float(N-1);}a=b;}
  // otwor oka: gorna i dolna powieka razem
  bool w=false;vec2 e=P(4+uK,1);for(int i=0;i<2*N-2;i++){vec2 b=i<N?P(2+uK,i):P(4+uK,2*N-2-i);if((b.y>p.y)!=(e.y>p.y)&&p.x<(e.x-b.x)*(p.y-b.y)/(e.y-b.y)+b.x)w=!w;e=b;}
  float oko=w?min(m,md):-min(m,md),I=uIod,ostre=max(.0035*I,.6);
  float otw=smoothstep(-ostre,ostre,oko);
  float fi=u*float(N-1);int j=min(int(fi),N-2);vec2 br=mix(P(6+uK,j),P(6+uK,j+1),fi-float(j));
  vec2 wA=P(2+uK,0),wB=P(2+uK,N-1);
  float ex=dot(p-wB,uOs)/I,en=-dot(p-wA,uOs)/I;           // za kacikami
  float wys=max(dot(br-q,uGora),.12*I),h=dot(p-q,uGora),v=h/(wys*uWysC);
  float nad=smoothstep(-.012,.012,h/I);
  // za zewnetrznym kacikiem cien ucieka ku koncowi brwi
  float kon=ex>0.?exp(-pow(max(0.,ex-max(0.,h/I)*.35)/.08,2.))*smoothstep(-.02,.03,h/I+ex*.12):1.;
  float pocz=smoothstep(.03,.34,u)*(en>0.?exp(-pow(en/.012,2.)):1.);
  float cien,gleb,sk=exp(-pow(md/(.017*I),2.))*smoothstep(.12,.75,ud)*(1.-otw)*(1.-nad);
  if(uCien==1){cien=(1.-smoothstep(.34,.92,v));gleb=(1.-smoothstep(.03,.52,v))*mix(.72,1.,smoothstep(.2,.8,u));sk*=1.25;}
  else if(uCien==2){float zal=exp(-pow((v-.4)/.2,2.))*smoothstep(.18,.62,u);cien=(1.-smoothstep(.26,.78,v))*mix(.55,1.,smoothstep(.2,.75,u));gleb=max(zal*.8,smoothstep(.55,1.,u)*(1.-smoothstep(.12,.62,v)));sk*=.75;}
  else{cien=1.-smoothstep(.2,.8,v);gleb=.38*exp(-pow((v-.4)/.18,2.))*smoothstep(.1,.6,u)+.3*(1.-smoothstep(0.,.16,v));sk*=.35;}
  // osobny kolor w kaciku: litera V na zewnatrz powieki i miekki ogon w zalamaniu
  if(uKacik>0.)gleb=max(smoothstep(.5,.96,u)*(1.-smoothstep(.2,.78,v)),.8*exp(-pow((v-.42)/.17,2.))*smoothstep(.26,.8,u));
  cien*=pocz*kon*nad;gleb*=pocz*kon*nad;
  cien=max(cien,sk*.8)*(1.-otw);gleb=max(gleb,sk*(uKacik>0.?smoothstep(.5,.95,ud)*1.6:.6))*(1.-otw);
  float bl=exp(-pow((u-.48)/.2,2.))*(1.-smoothstep(.1,.36,v))*nad*(1.-otw);
  vec2 ka=p-(wA+(uGora*.004-uOs*.004)*I);bl=max(bl,.75*exp(-dot(ka,ka)/pow(.024*I,2.))*(1.-otw));
  float kr=obrys(p,8+uK,64);kr=smoothstep(-ostre*.9,ostre,kr);
  float rz=exp(-pow(max(0.,h/I-.012)/.05,2.))*step(0.,h)+exp(-pow(md/(.026*I),2.))*.75*(1.-step(0.,h));
  rz=max(rz,exp(-pow(m/(.018*I),2.)))*smoothstep(.06,.3,mix(ud,u,nad))*(1.-smoothstep(.006*I,.02*I,oko))*(1.-smoothstep(.05,.09,max(ex,en)));
  float bz=obrys(p,10+uK,28);float bw=smoothstep(-.026*I,.012*I,bz);
  o1=vec4(cien,gleb,bl,kr);o2=vec4(0.,clamp(rz,0.,1.),bw,otw);
}`;
export const WIERZCH_RZES = `${G}
layout(location=0) in vec2 aPoz;layout(location=1) in vec2 aBrzeg;uniform vec2 uWym;out vec2 vB;void main(){vB=aBrzeg;gl_Position=vec4(aPoz/uWym*2.-1.,0.,1.);}`;
export const RZESY = `${G}
in vec2 vB;out vec4 o;void main(){float k=1.-vB.x*vB.x;o=vec4(k*sqrt(k)*vB.y,0.,0.,0.);}`;

const KOLOR = `
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 srgb(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
float jas(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
uniform vec3 uCera;
// jak bardzo piksel przypomina skore tej osoby: wlosy, tlo i palce w cieniu odpadaja
float skoropodobne(vec3 c){float y=jas(c)+.004;vec3 a=log((c+.004)/y),b=log((uCera+.004)/(jas(uCera)+.004));return 1.-smoothstep(.5,1.05,length(a-b));}`;
/** Swiatlo i koloryt skory bez wlosow, oczu, brwi oraz ust, usrednione szeroko. */
export const ZBIERZ = `${G}
in vec2 vUv;uniform sampler2D uKl,uSk,uUs,uO2;uniform float uLod;out vec4 o;${KOLOR}
void main(){vec3 c=lin(textureLod(uKl,vUv,uLod).rgb);vec4 e=texture(uO2,vUv);float w=texture(uSk,vUv).a*(1.-texture(uUs,vUv).r)*(1.-e.b)*(1.-e.a)*(1.-.7*e.g)*skoropodobne(c)*smoothstep(.12,.4,jas(c)/jas(uCera));o=vec4(sqrt(c)*w,w);}`;
export const ROZMYJ = `${G}
in vec2 vUv;uniform sampler2D uT;uniform vec2 uKrok;out vec4 o;void main(){vec4 s=vec4(0.);float n=0.;for(int i=-8;i<=8;i++){float g=exp(-float(i*i)/24.);s+=texture(uT,vUv+uKrok*float(i))*g;n+=g;}o=s/n;}`;

export const CALOSC = `${G}
in vec2 vUv;out vec4 wynik;
uniform sampler2D uKl,uSk,uUs,uO1,uO2,uNi;uniform vec2 uWym;uniform float uIod,uLustro,uPodzial,uJest;
uniform vec3 uK[12];uniform float uI[12],uOmbre,uOdrzuc;uniform vec3 uWarga,uSwiatlo;uniform float uEks,uWargaP;uniform int uFin;
uniform vec2 uSr,uOs,uDol;uniform float uPol;uniform vec4 uOkoA[2];${KOLOR}
const int BAZA=0,BRONZ=1,ROZ=2,BLASK=3,CIEN=4,BLYSK=5,KRESKA=6,RZESY=7,BRWI=8,KONTUR=9,POMADKA=10,KACIK=11;
float los(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}
float szum(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(los(i),los(i+vec2(1,0)),f.x),mix(los(i+vec2(0,1)),los(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 uv=vec2(mix(vUv.x,1.-vUv.x,uLustro),1.-vUv.y);vec4 kl=texture(uKl,uv);
  if(uOdrzuc>.5&&gl_FragCoord.x<uPodzial)discard;
  if(uJest<.5||gl_FragCoord.x<uPodzial){wynik=vec4(kl.rgb,1.);return;}
  vec4 sk=texture(uSk,uv),us=texture(uUs,uv),o1=texture(uO1,uv),o2=texture(uO2,uv);
  if(max(max(max(sk.r,sk.g),max(sk.b,sk.a)),max(max(us.r,o1.r),max(max(o1.a,o2.r),max(o2.g,o2.b))))<.002){wynik=vec4(kl.rgb,1.);return;}
  vec2 px=uv*uWym;vec3 c=lin(kl.rgb),c0=c;float Y=jas(c),Ys=jas(uCera);
  vec2 r=vec2(.0135*uIod)/uWym;float lod=max(0.,log2(.0095*uIod));
  vec3 lo=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.7854+.39;lo+=lin(textureLod(uKl,uv+vec2(cos(a),sin(a))*r*(i%2==0?1.:.55),lod).rgb);}lo/=8.;
  float Yl=max(jas(lo),1e-4);
  vec4 ni=texture(uNi,uv);vec3 sz=ni.a>.015?pow(ni.rgb/ni.a,vec3(2.)):uCera*clamp(Yl/Ys,.2,1.2);float Yz=max(jas(sz),1e-4);
  float podobne=mix(1.,skoropodobne(lo),.9)*smoothstep(.16,.5,Yl/Yz);
  vec3 barwa=uSwiatlo*uEks;
  float bezust=1.-us.r,bezoka=1.-o2.a;

  // PODKLAD: wyrownuje plamy oraz koloryt, pory i mimika zostaja
  float b=uI[BAZA]*sk.a*podobne*bezust*bezoka*(1.-.95*o2.b)*(1.-.75*o2.g*smoothstep(.1,.4,1.-Y/Yl));
  if(b>.001){
    float ln=log(Yz/Yl),kraw=exp(-pow(ln/.34,2.));
    float Yn=Yl*exp(ln*.42*b*kraw);
    vec3 ch=lo/Yl,cel=mix(sz/Yz,uCera/Ys,.12);vec3 pg=uK[BAZA]*uSwiatlo;cel=mix(cel,pg/jas(pg),.06);
    vec3 n=mix(ch,cel,.5*b)*Yn;
    vec3 fakt=pow(max(c/lo,vec3(1e-3)),vec3(1.-.2*b));
    c=mix(c,n*fakt,smoothstep(0.,.05,b));
  }
  float cz=podobne*bezust*bezoka*(1.-o2.b*.9);
  #define STOS(k) (uK[k]*barwa/max(uCera,vec3(.02)))
  // pigment pochlania swiatlo warstwami, wiec wagi mnoza sie, a kolor nie szarzeje
  #define PIG(st,w) exp(log(max(st,vec3(.01)))*(w))
  // BRONZER i ROZ: pigment pochlania swiatlo, wiec skora pod spodem dalej zyje
  c*=PIG(min(STOS(BRONZ),1.),sk.g*uI[BRONZ]*.5*cz);
  {vec3 rz=min(STOS(ROZ),.97);rz.b=mix(rz.g,min(rz.b,rz.g*1.5),.45);c*=PIG(rz,sk.r*uI[ROZ]*.5*cz*(1.-.45*smoothstep(1.05,1.7,Yl/Ys)));}
  // ROZSWIETLACZ: blysk tylko tam, gdzie naprawde pada swiatlo
  {float w=sk.b*uI[BLASK]*cz;float pada=smoothstep(.62,1.35,Yl/Ys);c+=uK[BLASK]*uSwiatlo*Ys*w*(.05+.2*pada)*pow(clamp(Y/Yl,.6,1.6),1.6);}

  // OCZY; kosmyk wlosow przed okiem zostaje czysty
  float odkryte=mix(smoothstep(.1,.3,Yl/Yz),1.,smoothstep(.25,.7,o2.g));o1*=odkryte;
  int ko=distance(px,uOkoA[0].xy)<distance(px,uOkoA[1].xy)?0:1;vec2 lp=px-uOkoA[ko].xy;lp=vec2(dot(lp,uOkoA[ko].zw),dot(lp,vec2(-uOkoA[ko].w,uOkoA[ko].z)))/uIod;
  if(o1.r+o1.b>.002){
    float zi=.93+.14*szum(lp*210.);vec3 st=clamp(STOS(CIEN),0.,1.6);
    float w=clamp(o1.r*uI[CIEN]*zi,0.,1.),g=clamp(o1.g*uI[CIEN]*zi,0.,1.)*step(uI[KACIK],0.),kk=clamp(o1.g*uI[KACIK]*zi,0.,1.);
    // puder przykrywa zylki oraz zaczerwienienia powieki
    vec3 kry=mix(c,uCera*(Yl/Ys)*(Y/Yl),.35*w);
    c=kry*PIG(st,w*.82);
    c*=PIG(clamp(st*.7,.02,1.),g*.36);
    if(kk>.001)c=mix(c,uCera*(Yl/Ys)*(Y/Yl),.2*kk)*PIG(clamp(STOS(KACIK),0.,1.4),kk*.86);
    float s=o1.b*uI[BLYSK];
    if(s>.002){float sw=clamp(Yl/Ys,.25,1.35);vec3 pe=uK[BLYSK]*uSwiatlo*Ys*1.25*sw;
      c=mix(c,pe*(Y/Yl),s*.5);
      float dr=los(floor(lp*430.)),dr2=los(floor(lp*270.)+7.);
      c+=uK[BLYSK]*uSwiatlo*Ys*s*sw*(smoothstep(.93,1.,dr)*.55+smoothstep(.965,1.,dr2)*.8);}
  }
  // BRWI: ciemnieja prawdziwe wloski, a miedzy nimi zostaje cien pudru
  {float z=o2.b*uI[BRWI];if(z>.002){float wl=smoothstep(.12,.62,1.-Y/Yz);vec3 pb=uK[BRWI]*barwa;
    vec3 kol=pb/max(jas(pb),1e-4)*Y;c=mix(c,mix(c,kol,.55)*mix(1.,.62,wl),z*wl);
    float ge=smoothstep(.1,.4,1.-jas(lin(textureLod(uKl,uv,log2(.03*uIod)).rgb))/Yz);c*=mix(vec3(1.),clamp(pb*1.15/max(sz,vec3(.02)),.12,1.),z*.4*ge*(1.-.5*wl));}}
  // KRESKA
  {float a=o1.a*uI[KRESKA]*(1.-smoothstep(.75,1.,o2.a)*.85);vec3 kk=uK[KRESKA]*barwa*(.55+.35*clamp(Y/Yl,.5,1.6))+Ys*.0012;c=mix(c,kk,min(a*1.02,1.)*.992);}
  // WLASNE RZESY: tusz przyciemnia to, co juz tam rosnie
  {float z=o2.g*uI[RZESY];if(z>.002){float Yr=max(jas(lin(textureLod(uKl,uv,log2(.026*uIod)).rgb)),Yl);float ci=smoothstep(.08,.42,1.-Y/Yr);c=mix(c,uK[RZESY]*barwa*.55,z*ci*.72);}}
  c=mix(c,uK[RZESY]*barwa*.5+Ys*.003,o2.r*min(1.,uI[RZESY]*1.05));

  // USTA
  float il=uI[POMADKA],ik=uI[KONTUR];
  if(us.r>.002&&(il>.001||ik>.001)){
    float Yw=max(jas(uWarga),.01),s=Y/Yw,sg=Yl/Yw;
    float fak=clamp(Y/Yl,.3,2.2);fak=pow(fak,uFin==0?1.5:uFin==1?1.25:.8);
    float ss=sg*fak;
    float cie=ss<1.?pow(ss,.94):1.+(uFin==0?.3:.42)*(1.-exp(-(ss-1.)*1.6));cie*=mix(.84,1.,smoothstep(0.,.3,us.b));
    vec3 P=uK[POMADKA]*barwa;
    // ombre: brzeg w kolorze konturowki, srodek jasniejszy
    if(uOmbre>0.){vec3 bg=ik>.001?uK[KONTUR]*barwa:P*.42;P=mix(mix(P,P*1.22+.012*barwa,uOmbre*.5*smoothstep(.45,.95,us.b)),bg,uOmbre*(1.-smoothstep(.04,.58,us.b)));}
    vec3 plama=c0*mix(vec3(1.),clamp(P/max(uWarga,vec3(.02)),0.,1.6),clamp(il*1.25,0.,1.));
    vec3 kry=P*cie;
    vec3 ku=mix(plama,kry,smoothstep(.12,.72,il)*(uFin==2?.55:1.));
    // odbicie prawdziwego swiatla, ktore bylo na wargach
    float pr=max(uWargaP/Yw,1.12),mok=smoothstep(pr*.92,pr*1.55,s);
    // polysk z wypuklosci wargi: waski refleks, porwany przez jej prawdziwa fakture
    vec2 lu=px-uSr;float x=dot(lu,uOs)/uPol,dolna=us.a,fala=szum(vec2(x*13.+3.,dolna*7.))-.5,h=us.b+fala*.09;
    float sr=dolna>.5?exp(-pow((h-.4)/.1,2.))*exp(-pow(abs(x)/.4,3.)):exp(-pow((h-.34)/.08,2.))*exp(-pow((abs(x)-.19)/.12,2.))*.75;
    float szer=dolna>.5?exp(-pow((us.b-.42)/.24,2.))*exp(-pow(x/.55,2.)):exp(-pow((us.b-.4)/.2,2.))*exp(-pow(x/.5,2.))*.6;
    float por=smoothstep(.84,1.1,Y/Yl);
    float bl=uFin==2?sr*mix(.35,1.,por)*.95+szer*.16+mok*.6:uFin==1?szer*mix(.55,1.,por)*.1+mok*.16:mok*.03;
    ku+=uSwiatlo*Yw*bl*clamp(sg,.35,1.5);
    float al=us.r*clamp(.25+il*1.05,0.,.985)*step(.001,il);
    c=mix(c,ku,al);
    if(ik>.001){vec3 L=uK[KONTUR]*barwa*cie;c=mix(c,L,us.g*ik*.72);}
  }
  wynik=vec4(srgb(c),1.);
}`;
