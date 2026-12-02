export function buildAppleCake(THREE, design, group, random) {
  const profile = new THREE.SplineCurve([
    [0, .025], [.7, .025], [1.10, .09], [1.43, .37], [1.6, .76],
    [1.71, 1.17], [1.66, 1.47], [1.41, 1.73], [1.03, 1.86],
    [.67, 1.88], [.35, 1.79], [.15, 1.67], [0, 1.66]
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.LatheGeometry(profile.getPoints(80), 96);
  const blush = new THREE.Color(design.colors[0]).convertSRGBToLinear();
  const plum = new THREE.Color('#4e2456').convertSRGBToLinear().lerp(blush, .36);
  const glaze = new THREE.Color(design.cream).convertSRGBToLinear();
  const positions = geometry.attributes.position;
  const colors = [];
  const smooth = THREE.MathUtils.smoothstep;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const angle = Math.atan2(z, x);
    const lobe = 1 + .036 * Math.cos(angle * 5) * smooth(y, .2, 1.6);
    positions.setXYZ(i, x * lobe, y, z * lobe);
    const color = plum.clone().lerp(blush, smooth(y + .13 * Math.cos(angle + 1), .02, 1.47));
    if (design.creamStyle !== 'none') {
      const drip = 1.37 - .28 * Math.pow(.5 + .5 * Math.cos(8 * angle + Math.sin(3 * angle)), 3);
      color.lerp(glaze, smooth(y - drip, -.07, .16) * .92);
    }
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const velvet = design.skin === 'velvet';
  const apple = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({
    vertexColors: true, transparent: !velvet, opacity: velvet ? 1 : .87,
    roughness: velvet ? .62 : .34, clearcoat: velvet ? 0 : .48, clearcoatRoughness: .32,
    emissive: '#40162c', emissiveIntensity: .2
  }));
  apple.name = '苹果渐变淋面';
  group.add(apple);

  const stemPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(.03, 1.67, -.08), new THREE.Vector3(.18, 1.92, -.12),
    new THREE.Vector3(.40, 2.15, -.24), new THREE.Vector3(.56, 2.22, -.29)
  ]);
  const stemMaterial = new THREE.MeshStandardMaterial({ color: '#45725d', roughness: .38 });
  group.add(new THREE.Mesh(new THREE.TubeGeometry(stemPath, 22, .081, 10, false), stemMaterial));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(.081, 12, 8), stemMaterial);
  tip.position.copy(stemPath.getPoint(1));
  group.add(tip);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12),
    new THREE.MeshStandardMaterial({ color: '#80b192', roughness: .4 }));
  leaf.scale.set(.31, .045, .128);
  leaf.position.set(.58, 2.04, -.16);
  leaf.rotation.set(.55, -.27, .32);
  group.add(leaf);

  if (design.sprinkles) {
    const points = [];
    for (let i = 0; i < 360; i++) {
      const { x, y } = profile.getPoint(.17 + random() * .79);
      const angle = random() * Math.PI * 2;
      const radius = x * (1 + .036 * Math.cos(angle * 5) * smooth(y, .2, 1.6)) + .03;
      points.push(radius * Math.sin(angle), y + .018, radius * Math.cos(angle));
    }
    const sparkles = new THREE.BufferGeometry();
    sparkles.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    const material = new THREE.ShaderMaterial({
      uniforms: { opacity: { value: .69 }, pixelRatio: { value: Math.min(globalThis.devicePixelRatio || 1, 1.6) } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float pixelRatio; varying float brightness;
        void main(){brightness=.24+.76*fract(sin(dot(position,vec3(12.9898,78.233,39.42)))*43758.5453);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        gl_PointSize=(1.0+4.5*brightness*brightness)*pixelRatio;}`,
      fragmentShader: `uniform float opacity; varying float brightness;
        void main(){vec2 p=gl_PointCoord-.5; float r=length(p);
        float dotGlow=exp(-dot(p,p)*26.0)*(1.0-smoothstep(.25,.5,r));
        float rays=exp(-min(abs(p.x),abs(p.y))*28.0)*max(0.0,1.0-r*2.0);
        gl_FragColor=vec4(mix(vec3(1.0,.35,.64),vec3(1.0,.92,.76),brightness),
          (dotGlow*.76+rays*.24)*brightness*opacity);}`
    });
    const dust = new THREE.Points(sparkles, material);
    dust.name = '苹果星点';
    group.add(dust);
  }
}
