// RIPPLES ON THE WATER. This is a small simulation: real waves that spread out, meet and fade away.
// It covers a square around you, and everything that touches water pushes on it: boats, submarines that surface,
// cars in puddles, raindrops, explosions, and the wind under a helicopter.
//
// How it works: a picture of 512 x 512 points remembers how high the water is at each point now, and how high it was
// a moment ago. Every step, each point is pulled towards the height of its four neighbours. That alone makes waves.
//   red = height now, green = height before, blue = white foam
'use strict';

const RIPPLE_PIXELS = 512;
// At most this many things can push the water in one step.
const MAX_PUSHES = 10;

const ripples = (() => {
  const makeTarget = () => {
    const target = new THREE.WebGLRenderTarget(RIPPLE_PIXELS, RIPPLE_PIXELS, {
      type: THREE.HalfFloatType,
      depthBuffer: false
    });
    target.texture.wrapS = target.texture.wrapT = THREE.RepeatWrapping;
    return target;
  };
  let now = makeTarget();
  let next = makeTarget();
  // Pushes that wait for the next step.
  const queue = [];
  const lines = Array.from({ length: MAX_PUSHES }, () => new THREE.Vector4());
  const sizes = Array.from({ length: MAX_PUSHES }, () => new THREE.Vector4());
  const pass = makeScreenPass(
    {
      t: { value: null },
      uC: shaderValues.uRipC,
      uS: shaderValues.uRipS,
      uLine: { value: lines },
      uSize: { value: sizes },
      uCount: { value: 0 },
      uSeed: { value: 0 }
    },
    `uniform sampler2D t;uniform vec2 uC;uniform float uS,uSeed;uniform vec4 uLine[${MAX_PUSHES}],uSize[${MAX_PUSHES}];uniform int uCount;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1))+uSeed)*4375.5);}
    void main(){
      float e=1./${RIPPLE_PIXELS.toFixed(1)};
      vec4 c=texture2D(t,v);
      // The four neighbours.
      float around=texture2D(t,v+vec2(e,0.)).r+texture2D(t,v-vec2(e,0.)).r+texture2D(t,v+vec2(0.,e)).r+texture2D(t,v-vec2(0.,e)).r;
      float h=(around*.5-c.g)*.988;
      float foam=c.b*.9945;
      // Where in the world this point is. The picture repeats, so we take the copy nearest to you.
      vec2 p=v*uS; p+=floor((uC-p)/uS+.5)*uS;
      for(int i=0;i<${MAX_PUSHES};i++){ if(i>=uCount)break;
        vec2 a=uLine[i].xy,b=uLine[i].zw,ab=b-a; float k=clamp(dot(p-a,ab)/max(dot(ab,ab),.0001),0.,1.);
        float d=length(p-a-ab*k)/uSize[i].x;
        h-=uSize[i].y*exp(-d*d*2.5);
        foam=max(foam,uSize[i].z*(1.-smoothstep(.35,1.1,d))*(.55+.45*hash(floor(p*6.))));
      }
      // Fade out near the edge of the square.
      float edge=1.-smoothstep(.38,.47,length(p-uC)/uS);
      gl_FragColor=vec4(clamp(h,-2.,2.)*edge,c.r*edge,foam*edge,1.);
    }`
  );

  let waiting = 0;
  let quiet = 999;
  return {
    // Pushes the water along the line from x0, z0 to x1, z1. size in metres, strength = how hard, foam = 0 to 1.
    push(x0, z0, x1, z1, size, strength, foam = 0) {
      if (queue.length < 60) {
        queue.push([x0, z0, x1, z1, size, strength, foam]);
      }
    },
    // One round splash.
    drop(x, z, size, strength, foam = 0) {
      this.push(x, z, x, z, size, strength, foam);
    },
    // Flat water again, for a new world.
    clear() {
      queue.length = 0;
      quiet = 999;
      for (const target of [now, next]) {
        renderer.setRenderTarget(target);
        const color = renderer.getClearColor(new THREE.Color());
        const alpha = renderer.getClearAlpha();
        renderer.setClearColor(0x000000, 1);
        renderer.clear();
        renderer.setClearColor(color, alpha);
      }
      shaderValues.tRip.value = now.texture;
    },
    // Moves the waves forward. x, z = where you are. size = how many metres the square covers.
    step(dt, x, z, size) {
      shaderValues.uRipC.value.set(x, z);
      shaderValues.uRipS.value = size;
      quiet = queue.length ? 0 : quiet + dt;
      // Nothing has touched the water for a while: save the phone's battery.
      if (quiet > 12) {
        return;
      }
      waiting = Math.min(waiting + dt * 60, 2);
      while (waiting >= 1) {
        waiting--;
        const count = Math.min(MAX_PUSHES, queue.length);
        for (let i = 0; i < count; i++) {
          const q = queue.shift();
          lines[i].set(q[0], q[1], q[2], q[3]);
          sizes[i].set(q[4], q[5], q[6], 0);
        }
        pass.uniforms.uCount.value = count;
        pass.uniforms.uSeed.value = Math.random() * 10;
        pass.uniforms.t.value = now.texture;
        drawQuad(pass, next);
        [now, next] = [next, now];
      }
      if (queue.length > 24) {
        queue.splice(0, queue.length - 24);
      }
      shaderValues.tRip.value = now.texture;
    }
  };
})();
