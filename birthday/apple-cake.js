export function buildAppleCake(THREE, design, group, random) {
  const profile = new THREE.SplineCurve([
    [0, .025], [.7, .025], [1.10, .09], [1.43, .37], [1.6, .76],
    [1.71, 1.17], [1.66, 1.47], [1.41, 1.73], [1.03, 1.86],
    [.67, 1.88], [.35, 1.79], [.15, 1.67], [0, 1.66]
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.LatheGeometry(profile.getPoints(80), 96);
  const blush = new THREE.Color(design.colors[0]).convertSRGBToLinear();
  const plum = new THREE.Color('#651640').convertSRGBToLinear().lerp(blush, .25);
  const peach = new THREE.Color('#ffb17f').convertSRGBToLinear();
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
    color.lerp(peach, .29 * smooth(y, .55, 1.45) * (.58 + .42 * Math.sin(angle + .6)));
    if (design.creamStyle !== 'none') {
      const drip = 1.45 - .46 * Math.pow(.5 + .5 * Math.cos(7 * angle + .17 * Math.sin(3 * angle)), 2.5);
      const edge = y - drip;
      const gilding = 1 - smooth(Math.abs(edge - .01), .012, .043);
      color.lerp(glaze, smooth(edge, -.022, .11) * .93);
      color.lerp(peach, gilding * .52);
    }
    colors.push(color.r, color.g, color.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const velvet = design.skin === 'velvet';
  const apple = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({
    vertexColors: true, transparent: !velvet, opacity: velvet ? 1 : .94,
    roughness: velvet ? .62 : .28, clearcoat: velvet ? 0 : .72, clearcoatRoughness: .28,
    emissive: '#40162c', emissiveIntensity: .2
  }));
  apple.name = '苹果渐变淋面';
  group.add(apple);

  const stemPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(.03, 1.67, -.08), new THREE.Vector3(.18, 1.92, -.12),
    new THREE.Vector3(.40, 2.15, -.24), new THREE.Vector3(.56, 2.22, -.29)
  ]);
  const stemMaterial = new THREE.MeshStandardMaterial({ color: '#386b51', roughness: .38 });
  group.add(new THREE.Mesh(new THREE.TubeGeometry(stemPath, 22, .081, 10, false), stemMaterial));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(.081, 12, 8), stemMaterial);
  tip.position.copy(stemPath.getPoint(1));
  group.add(tip);
  const leafGroup = new THREE.Group();
  leafGroup.position.set(.24, 1.99, -.11);
  leafGroup.rotation.set(.47, -.24, .32);
  group.add(leafGroup);
  const leafGeometry = new THREE.PlaneGeometry(1, 1, 28, 12);
  const leafPositions = leafGeometry.attributes.position;
  const leafColors = [];
  const deepGreen = new THREE.Color('#2c7259').convertSRGBToLinear();
  const brightGreen = new THREE.Color('#95d5a0').convertSRGBToLinear();
  for (let i = 0; i < leafPositions.count; i++) {
    const t = leafPositions.getX(i) + .5, edge = leafPositions.getY(i) * 2;
    const arch = Math.sin(Math.PI * t);
    leafPositions.setXYZ(i, t * .78, (arch * (1 - edge * edge) * .14) + t * .04, edge * arch * .23);
    const tint = deepGreen.clone().lerp(brightGreen, .19 + t * .51 - Math.abs(edge) * .14);
    leafColors.push(tint.r, tint.g, tint.b);
  }
  leafGeometry.computeVertexNormals();
  leafGeometry.setAttribute('color', new THREE.Float32BufferAttribute(leafColors, 3));
  leafGroup.add(new THREE.Mesh(leafGeometry, new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: .43
  })));
  const vein = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, index) => {
    const t = index / 11;
    return new THREE.Vector3(t * .76, Math.sin(Math.PI * t) * .14 + t * .04 + .009, 0);
  }));
  leafGroup.add(new THREE.Mesh(new THREE.TubeGeometry(vein, 24, .009, 6, false),
    new THREE.MeshStandardMaterial({ color: '#cbe3a5', roughness: .5 })));

  if (design.sprinkles) {
    const points = [];
    for (let i = 0; i < 310; i++) {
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
        gl_PointSize=(1.0+6.7*pow(brightness,3.0))*pixelRatio;}`,
      fragmentShader: `uniform float opacity; varying float brightness;
        void main(){vec2 p=gl_PointCoord-.5; float r=length(p);
        float dotGlow=exp(-dot(p,p)*26.0)*(1.0-smoothstep(.25,.5,r));
        float rays=exp(-min(abs(p.x),abs(p.y))*28.0)*max(0.0,1.0-r*2.0);
        gl_FragColor=vec4(mix(vec3(1.0,.35,.64),vec3(1.0,.92,.76),brightness),
          (dotGlow*.68+rays*.32)*brightness*opacity);}`
    });
    const dust = new THREE.Points(sparkles, material);
    dust.name = '苹果星点';
    group.add(dust);

    const sugarStar = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const r = i % 2 ? .27 : 1;
      const x = Math.sin(angle) * r;
      const y = Math.cos(angle) * r;
      if (i === 0) sugarStar.moveTo(x, y);
      else sugarStar.lineTo(x, y);
    }
    sugarStar.closePath();
    const starGeometry = new THREE.ExtrudeGeometry(sugarStar, { depth: .14, bevelEnabled: false });
    const starMaterial = new THREE.MeshStandardMaterial({ color: '#ffd793', emissive: '#9b4e37', emissiveIntensity: .23, metalness: .35, roughness: .34 });
    for (let i = 0; i < 16; i++) {
      const angle = i * 2.39996;
      const { x, y } = profile.getPoint(.32 + ((i * 9) % 16) * .026);
      const radius = x * (1 + .036 * Math.cos(angle * 5) * smooth(y, .2, 1.6)) + .019;
      const star = new THREE.Mesh(starGeometry, starMaterial);
      star.position.set(radius * Math.sin(angle), y, radius * Math.cos(angle));
      star.rotation.set(-.24 * (y - 1), angle, (i % 5) * .28);
      star.scale.setScalar(.032 + (i % 4) * .018);
      group.add(star);
    }
  }
}
