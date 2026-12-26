/**
 * CODIV OS — Tactile 3D WebGL Engine (codiv Aesthetic)
 * Separated JavaScript Module
 * Renders frosted glass spheres, polished chrome pearls, lavender capsule & tactile lilac orb
 */

/* ═══ CODIV HERO 3D MASTERPIECE ═══ */
function initHero3DScene(canvasId = 'hero3dCanvas') {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof THREE === 'undefined') return;

    // SCENE & CAMERA
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
    camera.position.set(0, 0, 8.5);

    // RENDERER
    const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
    });
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    if (renderer.shadowMap) {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    // LIGHTING SYSTEM — Warm Studio & Ethereal Violet Fill
    const ambientLight = new THREE.AmbientLight(0xfff9f2, 1.2);
    scene.add(ambientLight);

    const mainKeyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    mainKeyLight.position.set(-5, 8, 7);
    scene.add(mainKeyLight);

    const fillLight = new THREE.DirectionalLight(0xf1e9ff, 0.9);
    fillLight.position.set(6, -3, 5);
    scene.add(fillLight);

    const violetRimLight = new THREE.PointLight(0xa78bfa, 2.8, 15);
    violetRimLight.position.set(2, 1, 3);
    scene.add(violetRimLight);

    const softPinkLight = new THREE.PointLight(0xf472b6, 1.2, 12);
    softPinkLight.position.set(-3, -2, 4);
    scene.add(softPinkLight);

    // ROOT 3D GROUP FOR MOUSE PARALLAX
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // MATERIALS
    // 1. Frosted Translucent Glass
    const frostedGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0.05,
        roughness: 0.18,
        transmission: 0.88,
        thickness: 1.4,
        ior: 1.48,
        transparent: true,
        opacity: 0.85,
        specularIntensity: 1.0,
        specularColor: 0xffffff
    });

    // 2. Liquid Mirror Chrome (Metallic Beads)
    const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xe8ecf2,
        metalness: 0.96,
        roughness: 0.08
    });

    // 3. Tactile Satin Lavender / Violet Capsule
    const lavenderMat = new THREE.MeshStandardMaterial({
        color: 0x8b5cf6,
        metalness: 0.25,
        roughness: 0.28
    });

    // 4. Soft Lilac Matte Orb
    const lilacOrbMat = new THREE.MeshStandardMaterial({
        color: 0x7c5cdb,
        metalness: 0.12,
        roughness: 0.42
    });

    // 5. Iridescent Tube Capsule Material
    const iridescentMat = new THREE.MeshStandardMaterial({
        color: 0x9370db,
        metalness: 0.35,
        roughness: 0.2
    });

    // 3D OBJECTS CREATION

    // Object A: Large Floating Frosted Glass Sphere (Center/Bottom Left)
    const bigGlassGeo = new THREE.SphereGeometry(0.9, 48, 48);
    const bigGlassSphere = new THREE.Mesh(bigGlassGeo, frostedGlassMat);
    bigGlassSphere.position.set(-1.6, -1.8, 0.4);
    worldGroup.add(bigGlassSphere);

    // Object B: Medium Frosted Glass Sphere (Top Right)
    const medGlassGeo = new THREE.SphereGeometry(0.55, 36, 36);
    const medGlassSphere = new THREE.Mesh(medGlassGeo, frostedGlassMat);
    medGlassSphere.position.set(3.4, 1.9, -0.2);
    worldGroup.add(medGlassSphere);

    // Object C: Small Clear Bubble (Center Right)
    const bubbleGeo = new THREE.SphereGeometry(0.32, 32, 32);
    const bubbleSphere = new THREE.Mesh(bubbleGeo, frostedGlassMat);
    bubbleSphere.position.set(1.9, 1.4, 0.6);
    worldGroup.add(bubbleSphere);

    // Object D: Large Chrome Sphere (Top Left)
    const bigChromeGeo = new THREE.SphereGeometry(0.48, 36, 36);
    const bigChromeSphere = new THREE.Mesh(bigChromeGeo, chromeMat);
    bigChromeSphere.position.set(-4.2, 1.8, 0.2);
    worldGroup.add(bigChromeSphere);

    // Object E: Textured Glittering Metallic Sphere (Top Right)
    const glitterChromeGeo = new THREE.SphereGeometry(0.68, 40, 40);
    const glitterChrome = new THREE.Mesh(glitterChromeGeo, chromeMat);
    glitterChrome.position.set(4.3, 1.5, 0.5);
    worldGroup.add(glitterChrome);

    // Object F: Soft Matte Lilac Tactile Sphere (Bottom Right)
    const lilacGeo = new THREE.SphereGeometry(0.45, 36, 36);
    const lilacSphere = new THREE.Mesh(lilacGeo, lilacOrbMat);
    lilacSphere.position.set(3.1, -0.9, 0.9);
    worldGroup.add(lilacSphere);

    // Object G: Lavender Curved Capsule / Torus (Bottom Left)
    const torusGeo = new THREE.TorusGeometry(0.45, 0.14, 24, 60, Math.PI * 1.5);
    const lavenderCapsule = new THREE.Mesh(torusGeo, lavenderMat);
    lavenderCapsule.position.set(-4.1, -1.7, 0.8);
    lavenderCapsule.rotation.set(0.4, 0.2, -0.7);
    worldGroup.add(lavenderCapsule);

    // Object H: Tiny Lavender Pill (Top Center)
    const pillGeo = new THREE.TorusGeometry(0.3, 0.1, 20, 50, Math.PI * 1.3);
    const tinyPill = new THREE.Mesh(pillGeo, iridescentMat);
    tinyPill.position.set(1.6, 1.8, 0.1);
    tinyPill.rotation.set(-0.3, 0.4, 0.8);
    worldGroup.add(tinyPill);

    // Object I: Clustered Chrome Beads & Pearls
    const pearlGeo = new THREE.SphereGeometry(0.09, 20, 20);
    const pearlPositions = [
        [-3.6, 1.6, 0.1], [-3.4, 1.9, 0.3], [-3.1, 1.4, 0.2],
        [-3.2, 1.7, 0.4], [-2.9, 1.8, 0.1], [-2.8, 1.4, 0.3],
        [-1.8, 1.5, -0.1], [-1.5, 1.8, 0.2], [-1.3, 1.4, 0.1],
        [-3.1, -1.4, 0.4], [-3.3, -1.7, 0.6], [-2.9, -1.8, 0.3],
        [4.2, -1.4, 0.2], [4.4, -1.1, 0.5], [4.6, -1.6, 0.3],
        [3.8, -1.8, 0.4], [4.1, -1.9, 0.2], [1.9, -1.6, 0.5]
    ];

    const pearls = [];
    pearlPositions.forEach(pos => {
        const pearl = new THREE.Mesh(pearlGeo, chromeMat);
        pearl.position.set(pos[0], pos[1], pos[2]);
        worldGroup.add(pearl);
        pearls.push({
            mesh: pearl,
            origX: pos[0],
            origY: pos[1],
            origZ: pos[2],
            freq: 0.8 + Math.random() * 0.8,
            offset: Math.random() * Math.PI * 2
        });
    });

    // MOUSE PARALLAX TRACKING
    let mouseX = 0, mouseY = 0;
    let targetRotX = 0, targetRotY = 0;

    window.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            mouseY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
            targetRotX = mouseY * 0.08;
            targetRotY = mouseX * 0.12;
        }
    });

    // RESIZE HANDLER
    function onResize() {
        if (!canvas) return;
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (canvas.width !== width || canvas.height !== height) {
            renderer.setSize(width, height, false);
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
        }
    }
    window.addEventListener('resize', onResize);
    onResize();

    // ANIMATION LOOP
    let clock = new THREE.Clock();
    function animate() {
        requestAnimationFrame(animate);
        const elapsed = clock.getElapsedTime();

        // Parallax smooth interpolation
        worldGroup.rotation.x += (targetRotX - worldGroup.rotation.x) * 0.05;
        worldGroup.rotation.y += (targetRotY - worldGroup.rotation.y) * 0.05;

        // Gentle floating harmonic oscillations
        bigGlassSphere.position.y = -1.8 + Math.sin(elapsed * 0.9) * 0.08;
        bigGlassSphere.position.x = -1.6 + Math.cos(elapsed * 0.7) * 0.05;

        medGlassSphere.position.y = 1.9 + Math.cos(elapsed * 1.1) * 0.06;
        bubbleSphere.position.y = 1.4 + Math.sin(elapsed * 1.3) * 0.07;

        bigChromeSphere.position.y = 1.8 + Math.sin(elapsed * 0.8 + 1) * 0.05;
        glitterChrome.position.y = 1.5 + Math.cos(elapsed * 0.75 + 0.5) * 0.07;
        glitterChrome.rotation.y += 0.003;

        lilacSphere.position.y = -0.9 + Math.sin(elapsed * 1.2 + 2) * 0.06;

        lavenderCapsule.rotation.z += 0.004;
        lavenderCapsule.position.y = -1.7 + Math.sin(elapsed * 0.85) * 0.06;

        tinyPill.rotation.y += 0.006;
        tinyPill.position.y = 1.8 + Math.cos(elapsed * 1.0) * 0.05;

        // Micro pearls floating oscillation
        pearls.forEach(p => {
            p.mesh.position.y = p.origY + Math.sin(elapsed * p.freq + p.offset) * 0.035;
        });

        // Dynamic light drifting
        violetRimLight.position.x = 2 + Math.sin(elapsed * 0.6) * 0.8;
        violetRimLight.position.y = 1 + Math.cos(elapsed * 0.8) * 0.5;

        renderer.render(scene, camera);
    }
    animate();
}

/* ═══ REVIEWS AMBIENT 3D / PARTICLE CANVAS ═══ */
function initReviewsCanvas() {
    const canvas = document.getElementById('reviewsCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0, height = 0;
    function resize() {
        const parent = canvas.parentElement;
        if (!parent) return;
        const rect = parent.getBoundingClientRect();
        width = canvas.width = rect.width;
        height = canvas.height = rect.height;
    }
    resize();
    window.addEventListener('resize', resize);

    // Subtle drifting ethereal star-dust / bubbles
    const particleCount = 42;
    const particles = [];
    for (let i = 0; i < particleCount; i++) {
        particles.push({
            x: Math.random() * (width || 800),
            y: Math.random() * (height || 500),
            radius: Math.random() * 2.5 + 1.2,
            vx: (Math.random() - 0.5) * 0.35,
            vy: (Math.random() - 0.5) * 0.35,
            alpha: Math.random() * 0.45 + 0.2,
            color: Math.random() > 0.4 ? '124, 58, 237' : '167, 139, 250'
        });
    }

    let mouseX = -9999, mouseY = -9999;
    const slab = canvas.closest('.reviews-canvas-slab') || canvas.parentElement;
    if (slab) {
        slab.addEventListener('mousemove', (e) => {
            const rect = canvas.getBoundingClientRect();
            mouseX = e.clientX - rect.left;
            mouseY = e.clientY - rect.top;
        });
        slab.addEventListener('mouseleave', () => {
            mouseX = -9999;
            mouseY = -9999;
        });
    }

    function draw() {
        requestAnimationFrame(draw);
        if (!width || !height) return;
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;

            if (p.x < 0) p.x = width;
            if (p.x > width) p.x = 0;
            if (p.y < 0) p.y = height;
            if (p.y > height) p.y = 0;

            // Draw particle glow
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
            ctx.fill();

            // Connect nearby particles with subtle ethereal line
            for (let j = i + 1; j < particles.length; j++) {
                const p2 = particles[j];
                const dx = p.x - p2.x;
                const dy = p.y - p2.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 115) {
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.strokeStyle = `rgba(139, 92, 246, ${0.12 * (1 - dist / 115)})`;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                }
            }

            // Repel / attract gently to mouse
            const dmx = p.x - mouseX;
            const dmy = p.y - mouseY;
            const distM = Math.sqrt(dmx * dmx + dmy * dmy);
            if (distM < 130) {
                p.x += (dmx / distM) * 0.7;
                p.y += (dmy / distM) * 0.7;
            }
        }
    }
    draw();
}

        /* ── 3D CATEGORY ULTRA-DETAILED MODELS ENGINE ── */
        function initCategory3DModels() {
            if (typeof THREE === 'undefined') return;

            const configs = [
                {
                    id: 'cat3d-iot',
                    color: 0x38bdf8,
                    accentColor: 0x60a5fa,
                    build: (group) => {
                        // 1. Multi-layered PCB Board with Copper Trace Bevel
                        const pcb = new THREE.Mesh(
                            new THREE.BoxGeometry(2.0, 0.1, 1.8),
                            new THREE.MeshStandardMaterial({ color: 0x06181e, metalness: 0.85, roughness: 0.25 })
                        );
                        group.add(pcb);

                        // 2. Gold Copper Traces (Line Segments)
                        const traceGeo = new THREE.BufferGeometry();
                        const traceVerts = [
                            -0.8, 0.06, -0.7,  -0.5, 0.06, -0.7,
                            -0.5, 0.06, -0.7,  -0.5, 0.06, -0.4,
                             0.5, 0.06, -0.7,   0.8, 0.06, -0.7,
                             0.8, 0.06, -0.7,   0.8, 0.06, -0.3,
                            -0.8, 0.06,  0.6,  -0.5, 0.06,  0.6,
                             0.5, 0.06,  0.6,   0.8, 0.06,  0.6
                        ];
                        traceGeo.setAttribute('position', new THREE.Float32BufferAttribute(traceVerts, 3));
                        const traceMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 2 });
                        const traces = new THREE.LineSegments(traceGeo, traceMat);
                        group.add(traces);

                        // 3. Central Silicon QFP Microcontroller
                        const mcu = new THREE.Mesh(
                            new THREE.BoxGeometry(0.85, 0.18, 0.85),
                            new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.9, roughness: 0.15 })
                        );
                        mcu.position.y = 0.08;
                        group.add(mcu);

                        // 4. Glowing Microchip Core Emblem
                        const emblem = new THREE.Mesh(
                            new THREE.BoxGeometry(0.45, 0.22, 0.45),
                            new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
                        );
                        emblem.position.y = 0.08;
                        group.add(emblem);

                        // 5. 16 Perimeter Extruded Silver Lead Pins
                        const pinMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.95, roughness: 0.05 });
                        const pinGeo = new THREE.BoxGeometry(0.12, 0.04, 0.04);
                        for (let side = 0; side < 4; side++) {
                            for (let i = 0; i < 4; i++) {
                                const pin = new THREE.Mesh(pinGeo, pinMat);
                                const offset = (i - 1.5) * 0.18;
                                if (side === 0) pin.position.set(0.48, 0.06, offset);
                                if (side === 1) pin.position.set(-0.48, 0.06, offset);
                                if (side === 2) { pin.position.set(offset, 0.06, 0.48); pin.rotation.y = Math.PI / 2; }
                                if (side === 3) { pin.position.set(offset, 0.06, -0.48); pin.rotation.y = Math.PI / 2; }
                                group.add(pin);
                            }
                        }

                        // 6. SMD Resistors / Capacitors on PCB
                        const smd1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.2), new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.8 }));
                        smd1.position.set(-0.7, 0.08, -0.2);
                        group.add(smd1);
                        const smd2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.2), new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.8 }));
                        smd2.position.set(-0.7, 0.08, 0.1);
                        group.add(smd2);

                        // 7. Pulsing Status LEDs
                        const led1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
                        led1.position.set(0.7, 0.08, 0.3);
                        group.add(led1);
                        group.userData.led1 = led1;

                        const led2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
                        led2.position.set(0.7, 0.08, 0.5);
                        group.add(led2);
                        group.userData.led2 = led2;

                        // 8. Holographic Data Orbit with Electron Nodes
                        const dataOrbit = new THREE.Group();
                        group.add(dataOrbit);
                        group.userData.dataOrbit = dataOrbit;

                        const halo = new THREE.Mesh(
                            new THREE.TorusGeometry(1.35, 0.018, 16, 60),
                            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
                        );
                        halo.rotation.x = Math.PI / 2;
                        dataOrbit.add(halo);

                        for (let i = 0; i < 3; i++) {
                            const electron = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), new THREE.MeshBasicMaterial({ color: 0x60a5fa }));
                            const a = (i / 3) * Math.PI * 2;
                            electron.position.set(Math.cos(a) * 1.35, 0, Math.sin(a) * 1.35);
                            dataOrbit.add(electron);
                        }
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.x = 0.52 + (isHovered ? Math.sin(time * 3) * 0.12 : 0);
                        group.rotation.y += isHovered ? 0.045 : 0.012;
                        if (group.userData.dataOrbit) {
                            group.userData.dataOrbit.rotation.y += isHovered ? 0.08 : 0.025;
                        }
                        if (group.userData.led1) {
                            group.userData.led1.scale.setScalar(0.8 + Math.abs(Math.sin(time * 5)) * 0.5);
                        }
                    }
                },
                {
                    id: 'cat3d-ecom',
                    color: 0x10b981,
                    accentColor: 0x34d399,
                    build: (group) => {
                        // 1. Outer Holographic Hypercube (Tesseract)
                        const outerCube = new THREE.Mesh(
                            new THREE.BoxGeometry(1.6, 1.6, 1.6),
                            new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: true, transparent: true, opacity: 0.7 })
                        );
                        group.add(outerCube);
                        group.userData.outerCube = outerCube;

                        // 2. Inner Nested Cube (Tilted at 45 deg)
                        const innerCube = new THREE.Mesh(
                            new THREE.BoxGeometry(0.9, 0.9, 0.9),
                            new THREE.MeshBasicMaterial({ color: 0x34d399, wireframe: true, transparent: true, opacity: 0.85 })
                        );
                        group.add(innerCube);
                        group.userData.innerCube = innerCube;

                        // 3. Central Faceted Emerald Vault Token
                        const coreGem = new THREE.Mesh(
                            new THREE.OctahedronGeometry(0.5, 0),
                            new THREE.MeshStandardMaterial({ color: 0x064e3b, metalness: 0.92, roughness: 0.1, flatShading: true })
                        );
                        group.add(coreGem);
                        group.userData.coreGem = coreGem;

                        // 4. Orbiting Currency Gems
                        const gemGroup = new THREE.Group();
                        group.add(gemGroup);
                        group.userData.gemGroup = gemGroup;
                        for (let i = 0; i < 4; i++) {
                            const gem = new THREE.Mesh(
                                new THREE.OctahedronGeometry(0.14, 0),
                                new THREE.MeshBasicMaterial({ color: 0x34d399 })
                            );
                            const angle = (i / 4) * Math.PI * 2;
                            gem.position.set(Math.cos(angle) * 1.25, Math.sin(angle * 2) * 0.3, Math.sin(angle) * 1.25);
                            gemGroup.add(gem);
                        }

                        // 5. Vertical Laser Scan Plane
                        const scanPlane = new THREE.Mesh(
                            new THREE.PlaneGeometry(1.5, 1.5),
                            new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.2, side: THREE.DoubleSide })
                        );
                        scanPlane.rotation.x = Math.PI / 2;
                        group.add(scanPlane);
                        group.userData.scanPlane = scanPlane;
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.x += isHovered ? 0.035 : 0.01;
                        group.rotation.y += isHovered ? 0.045 : 0.015;
                        if (group.userData.innerCube) {
                            group.userData.innerCube.rotation.x -= isHovered ? 0.05 : 0.02;
                            group.userData.innerCube.rotation.z += isHovered ? 0.04 : 0.015;
                        }
                        if (group.userData.gemGroup) {
                            group.userData.gemGroup.rotation.y += isHovered ? 0.07 : 0.02;
                        }
                        if (group.userData.scanPlane) {
                            group.userData.scanPlane.position.y = Math.sin(time * (isHovered ? 6 : 2.5)) * 0.75;
                        }
                        group.position.y = Math.sin(time * (isHovered ? 4 : 2)) * 0.12;
                    }
                },
                {
                    id: 'cat3d-health',
                    color: 0x06b6d4,
                    accentColor: 0x22d3ee,
                    build: (group) => {
                        // 1. High-Density Double-Helix DNA Lattice (16 Base Pairs)
                        const helixGroup = new THREE.Group();
                        group.add(helixGroup);
                        group.userData.helixGroup = helixGroup;

                        const steps = 16;
                        for (let i = 0; i < steps; i++) {
                            const angle = (i / steps) * Math.PI * 2.5;
                            const y = (i - steps / 2) * 0.16;

                            // Horizontal Connecting Bar
                            const bar = new THREE.Mesh(
                                new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8),
                                new THREE.MeshStandardMaterial({ color: 0x0e3a4e, metalness: 0.8, roughness: 0.2 })
                            );
                            bar.position.y = y;
                            bar.rotation.y = angle;
                            bar.rotation.z = Math.PI / 2;
                            helixGroup.add(bar);

                            // Strand A Nucleotide Node (Cyan)
                            const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
                            s1.position.set(-0.7, y, 0);
                            s1.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
                            helixGroup.add(s1);

                            // Strand B Nucleotide Node (Electric Blue)
                            const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
                            s2.position.set(0.7, y, 0);
                            s2.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
                            helixGroup.add(s2);
                        }

                        // 2. Central Floating Medical Holographic Cross
                        const crossGroup = new THREE.Group();
                        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.65, 0.2), new THREE.MeshBasicMaterial({ color: 0x06b6d4 }));
                        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.2, 0.2), new THREE.MeshBasicMaterial({ color: 0x06b6d4 }));
                        crossGroup.add(crossV); crossGroup.add(crossH);
                        group.add(crossGroup);
                        group.userData.crossGroup = crossGroup;

                        // 3. Orbiting Vital Pulse Ring
                        const vitalRing = new THREE.Mesh(
                            new THREE.TorusGeometry(1.2, 0.015, 16, 60),
                            new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.6 })
                        );
                        vitalRing.rotation.x = Math.PI / 3;
                        group.add(vitalRing);
                        group.userData.vitalRing = vitalRing;
                    },
                    tick: (group, isHovered, time) => {
                        if (group.userData.helixGroup) {
                            group.userData.helixGroup.rotation.y += isHovered ? 0.06 : 0.018;
                        }
                        if (group.userData.crossGroup) {
                            group.userData.crossGroup.rotation.y -= isHovered ? 0.04 : 0.015;
                        }
                        if (group.userData.vitalRing) {
                            group.userData.vitalRing.rotation.z += isHovered ? 0.05 : 0.01;
                        }
                        const pulse = 1 + (isHovered ? Math.sin(time * 7) * 0.12 : Math.sin(time * 2.5) * 0.04);
                        group.scale.set(pulse, pulse, pulse);
                    }
                },
                {
                    id: 'cat3d-gaming',
                    color: 0xa855f7,
                    accentColor: 0xc084fc,
                    build: (group) => {
                        // 1. Central Multi-Faceted Angular Mecha Energy Reactor
                        const core = new THREE.Mesh(
                            new THREE.IcosahedronGeometry(0.7, 0),
                            new THREE.MeshStandardMaterial({ color: 0x1f0e38, metalness: 0.92, roughness: 0.1, flatShading: true })
                        );
                        group.add(core);

                        // 2. Floating Outer Mecha Armor Shields (4 Angular Plates)
                        const armorGroup = new THREE.Group();
                        group.add(armorGroup);
                        group.userData.armorGroup = armorGroup;

                        for (let i = 0; i < 4; i++) {
                            const plate = new THREE.Mesh(
                                new THREE.ConeGeometry(0.35, 0.8, 3),
                                new THREE.MeshStandardMaterial({ color: 0x3b156b, metalness: 0.85, roughness: 0.15, flatShading: true })
                            );
                            const angle = (i / 4) * Math.PI * 2;
                            plate.position.set(Math.cos(angle) * 1.1, 0, Math.sin(angle) * 1.1);
                            plate.rotation.y = angle + Math.PI / 2;
                            plate.rotation.z = Math.PI / 6;
                            armorGroup.add(plate);
                        }

                        // 3. Crossed Neon Laser Rings
                        const laserRing1 = new THREE.Mesh(
                            new THREE.TorusGeometry(1.35, 0.02, 16, 60),
                            new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.85 })
                        );
                        laserRing1.rotation.x = Math.PI / 3;
                        group.add(laserRing1);
                        group.userData.laserRing1 = laserRing1;

                        const laserRing2 = new THREE.Mesh(
                            new THREE.TorusGeometry(1.5, 0.015, 16, 60),
                            new THREE.MeshBasicMaterial({ color: 0xe879f9, transparent: true, opacity: 0.6 })
                        );
                        laserRing2.rotation.y = Math.PI / 4;
                        laserRing2.rotation.x = -Math.PI / 4;
                        group.add(laserRing2);
                        group.userData.laserRing2 = laserRing2;

                        // 4. Overclocked Particle Vortex
                        const pCount = 80;
                        const pGeo = new THREE.BufferGeometry();
                        const pPos = new Float32Array(pCount * 3);
                        for (let i = 0; i < pCount * 3; i += 3) {
                            const r = 0.8 + Math.random() * 0.8;
                            const th = Math.random() * Math.PI * 2;
                            pPos[i] = Math.cos(th) * r;
                            pPos[i + 1] = (Math.random() - 0.5) * 1.2;
                            pPos[i + 2] = Math.sin(th) * r;
                        }
                        pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
                        const pMat = new THREE.PointsMaterial({ color: 0xc084fc, size: 0.04, transparent: true, opacity: 0.8 });
                        const vortex = new THREE.Points(pGeo, pMat);
                        group.add(vortex);
                        group.userData.vortex = vortex;
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.x += isHovered ? 0.045 : 0.012;
                        group.rotation.y += isHovered ? 0.055 : 0.016;
                        if (group.userData.armorGroup) {
                            group.userData.armorGroup.rotation.y -= isHovered ? 0.07 : 0.02;
                        }
                        if (group.userData.laserRing1) {
                            group.userData.laserRing1.rotation.z += isHovered ? 0.08 : 0.02;
                        }
                        if (group.userData.vortex) {
                            group.userData.vortex.rotation.y += isHovered ? 0.1 : 0.03;
                        }
                    }
                },
                {
                    id: 'cat3d-corp',
                    color: 0xeab308,
                    accentColor: 0xfde047,
                    build: (group) => {
                        // 1. Cluster of 5 Architectural Towers with Floor Grid Lines
                        const towersGroup = new THREE.Group();
                        group.add(towersGroup);
                        group.userData.towersGroup = towersGroup;

                        const towerDefs = [
                            { w: 0.45, h: 2.4, d: 0.45, x: 0, z: 0, col: 0x262626 },
                            { w: 0.4, h: 1.8, d: 0.4, x: -0.45, z: 0.2, col: 0x1c1917 },
                            { w: 0.4, h: 1.6, d: 0.4, x: 0.45, z: -0.2, col: 0x1c1917 },
                            { w: 0.35, h: 1.3, d: 0.35, x: -0.35, z: -0.45, col: 0x171717 },
                            { w: 0.35, h: 1.1, d: 0.35, x: 0.4, z: 0.4, col: 0x171717 }
                        ];

                        towerDefs.forEach(td => {
                            const tower = new THREE.Mesh(
                                new THREE.BoxGeometry(td.w, td.h, td.d),
                                new THREE.MeshStandardMaterial({ color: td.col, metalness: 0.88, roughness: 0.12 })
                            );
                            tower.position.set(td.x, td.h / 2 - 1.1, td.z);
                            towersGroup.add(tower);

                            // Luminous Glass Floor Grid Wireframe
                            const wire = new THREE.Mesh(
                                new THREE.BoxGeometry(td.w * 1.02, td.h, td.d * 1.02),
                                new THREE.MeshBasicMaterial({ color: 0xeab308, wireframe: true, transparent: true, opacity: 0.35 })
                            );
                            wire.position.copy(tower.position);
                            towersGroup.add(wire);
                        });

                        // 2. Connecting Elevated Skybridges
                        const bridge1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.12), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.7 }));
                        bridge1.position.set(-0.22, 0.1, 0.1);
                        towersGroup.add(bridge1);

                        const bridge2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.12), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.7 }));
                        bridge2.position.set(0.22, -0.2, -0.1);
                        towersGroup.add(bridge2);

                        // 3. Golden Data Orbital Ring with Moving Signal Packets
                        const goldOrbit = new THREE.Group();
                        group.add(goldOrbit);
                        group.userData.goldOrbit = goldOrbit;

                        const goldRing = new THREE.Mesh(
                            new THREE.TorusGeometry(1.4, 0.018, 16, 64),
                            new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.8 })
                        );
                        goldRing.rotation.x = Math.PI / 3;
                        goldOrbit.add(goldRing);

                        for (let i = 0; i < 3; i++) {
                            const pkt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: 0xffffff }));
                            const a = (i / 3) * Math.PI * 2;
                            pkt.position.set(Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0);
                            goldRing.add(pkt);
                        }

                        // 4. Volumetric Base Grid Plane
                        const baseGrid = new THREE.GridHelper(2.5, 8, 0xeab308, 0x333333);
                        baseGrid.position.y = -1.1;
                        group.add(baseGrid);
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.045 : 0.01;
                        if (group.userData.goldOrbit) {
                            group.userData.goldOrbit.rotation.z += isHovered ? 0.06 : 0.018;
                        }
                        group.position.y = isHovered ? Math.sin(time * 3) * 0.1 : 0;
                    }
                }
            ];

            // Render each card scene with mouse-parallax tilt inside each card
            configs.forEach(cfg => {
                const canvas = document.getElementById(cfg.id);
                if (!canvas) return;

                const parentCard = canvas.closest('.solution-feature-box') || canvas.closest('.cat-card');
                let isHovered = false;
                let targetTiltX = 0, targetTiltY = 0;
                let currentTiltX = 0, currentTiltY = 0;

                if (parentCard) {
                    parentCard.addEventListener('mouseenter', () => { isHovered = true; });
                    parentCard.addEventListener('mousemove', (e) => {
                        const rect = parentCard.getBoundingClientRect();
                        targetTiltX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.6;
                        targetTiltY = -((e.clientY - rect.top) / rect.height - 0.5) * 0.6;
                    });
                    parentCard.addEventListener('mouseleave', () => {
                        isHovered = false;
                        targetTiltX = 0;
                        targetTiltY = 0;
                    });
                }

                const scene = new THREE.Scene();
                const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
                camera.position.z = 4.4;

                const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
                renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

                const group = new THREE.Group();
                scene.add(group);
                cfg.build(group);

                // Multi-Point Lighting for Specular Glints
                const light1 = new THREE.PointLight(cfg.color, 3.5, 12);
                light1.position.set(2.5, 3.5, 3.5);
                scene.add(light1);

                const light2 = new THREE.PointLight(cfg.accentColor, 2.0, 12);
                light2.position.set(-2.5, -2.5, 2.5);
                scene.add(light2);

                const amb = new THREE.AmbientLight(0x1e293b, 1.6);
                scene.add(amb);

                function resize() {
                    if (!canvas.parentElement) return;
                    const rect = canvas.parentElement.getBoundingClientRect();
                    const w = rect.width || 240;
                    const h = rect.height || 160;
                    camera.aspect = w / h;
                    camera.updateProjectionMatrix();
                    renderer.setSize(w, h, false);
                }
                resize();
                window.addEventListener('resize', resize);

                let clock = new THREE.Clock();
                function render() {
                    requestAnimationFrame(render);
                    const time = clock.getElapsedTime();

                    currentTiltX += (targetTiltX - currentTiltX) * 0.1;
                    currentTiltY += (targetTiltY - currentTiltY) * 0.1;
                    group.rotation.x += currentTiltY * 0.05;
                    group.rotation.y += currentTiltX * 0.05;

                    cfg.tick(group, isHovered, time);
                    renderer.render(scene, camera);
                }
                render();
            });
        }

        /* ── 3D AI AGENTS & DIGITAL AUTOMATION MODELS (SINGLE SHARED WEBGL CONTEXT) ── */
        function initAiAutomation3DModels() {
            if (typeof THREE === 'undefined') return;

            const aiConfigs = [
                {
                    id: 'cat3d-ai-agents',
                    color: 0x7c3aed,
                    accentColor: 0x38bdf8,
                    build: (group) => {
                        // Central Neural Core
                        const core = new THREE.Mesh(
                            new THREE.IcosahedronGeometry(0.68, 1),
                            new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.85, roughness: 0.18, emissive: 0x4c1d95, emissiveIntensity: 0.45 })
                        );
                        group.add(core);
                        group.userData.core = core;

                        const wire = new THREE.Mesh(
                            new THREE.IcosahedronGeometry(0.82, 1),
                            new THREE.MeshBasicMaterial({ color: 0x8b5cf6, wireframe: true, transparent: true, opacity: 0.65 })
                        );
                        group.add(wire);
                        group.userData.wire = wire;

                        // Dual Orbiting Synapse Rings with AI Nodes
                        const orbitGroup = new THREE.Group();
                        group.add(orbitGroup);
                        group.userData.orbitGroup = orbitGroup;

                        const ring1 = new THREE.Mesh(
                            new THREE.TorusGeometry(1.3, 0.022, 16, 64),
                            new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.78 })
                        );
                        ring1.rotation.x = Math.PI / 2.2;
                        orbitGroup.add(ring1);

                        const ring2 = new THREE.Mesh(
                            new THREE.TorusGeometry(1.12, 0.018, 16, 64),
                            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
                        );
                        ring2.rotation.y = Math.PI / 2.4;
                        ring2.rotation.x = Math.PI / 4;
                        orbitGroup.add(ring2);

                        const nodeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
                        for (let i = 0; i < 6; i++) {
                            const a = (i / 6) * Math.PI * 2;
                            const node = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), nodeMat);
                            node.position.set(Math.cos(a) * 1.3, Math.sin(a) * 0.25, Math.sin(a) * 1.3);
                            orbitGroup.add(node);
                        }
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.04 : 0.014;
                        if (group.userData.wire) {
                            group.userData.wire.rotation.x -= isHovered ? 0.03 : 0.01;
                            group.userData.wire.rotation.y += 0.008;
                        }
                        if (group.userData.orbitGroup) {
                            group.userData.orbitGroup.rotation.z = Math.sin(time * 0.8) * 0.25;
                            group.userData.orbitGroup.rotation.y += isHovered ? 0.05 : 0.02;
                        }
                        if (group.userData.core) {
                            const s = 1 + Math.sin(time * 3) * (isHovered ? 0.08 : 0.04);
                            group.userData.core.scale.setScalar(s);
                        }
                    }
                },
                {
                    id: 'cat3d-workflow',
                    color: 0xf97316,
                    accentColor: 0x8b5cf6,
                    build: (group) => {
                        // n8n-style interconnected workflow node graph
                        const nodePos = [
                            new THREE.Vector3(-1.15, 0.35, 0),
                            new THREE.Vector3(-0.35, -0.45, 0.25),
                            new THREE.Vector3(0.4, 0.45, -0.15),
                            new THREE.Vector3(1.15, -0.15, 0.1)
                        ];
                        const nodeColors = [0xf97316, 0x7c3aed, 0x38bdf8, 0x10b981];
                        const nodes = [];
                        nodePos.forEach((p, idx) => {
                            const n = new THREE.Mesh(
                                new THREE.BoxGeometry(0.46, 0.46, 0.36),
                                new THREE.MeshStandardMaterial({ color: nodeColors[idx], metalness: 0.72, roughness: 0.2, emissive: nodeColors[idx], emissiveIntensity: 0.3 })
                            );
                            n.position.copy(p);
                            group.add(n);
                            nodes.push(n);
                        });
                        group.userData.nodes = nodes;

                        // Connecting pipes
                        const lineVerts = [];
                        for (let i = 0; i < nodePos.length - 1; i++) {
                            lineVerts.push(nodePos[i].x, nodePos[i].y, nodePos[i].z);
                            lineVerts.push(nodePos[i + 1].x, nodePos[i + 1].y, nodePos[i + 1].z);
                        }
                        lineVerts.push(nodePos[0].x, nodePos[0].y, nodePos[0].z, nodePos[2].x, nodePos[2].y, nodePos[2].z);
                        const geo = new THREE.BufferGeometry();
                        geo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
                        group.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xf97316 })));

                        // Pulsing data packet sphere
                        const packet = new THREE.Mesh(
                            new THREE.SphereGeometry(0.11, 14, 14),
                            new THREE.MeshBasicMaterial({ color: 0xffffff })
                        );
                        group.add(packet);
                        group.userData.packet = packet;
                        group.userData.nodePos = nodePos;

                        // Outer framing ring
                        const halo = new THREE.Mesh(
                            new THREE.TorusGeometry(1.55, 0.015, 12, 64),
                            new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.38 })
                        );
                        halo.rotation.x = Math.PI / 2.6;
                        group.add(halo);
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.032 : 0.01;
                        group.rotation.x = Math.sin(time * 0.7) * 0.12;
                        const pts = group.userData.nodePos;
                        if (group.userData.packet && pts) {
                            const t = (time * (isHovered ? 1.5 : 0.8)) % (pts.length - 1);
                            const i = Math.floor(t);
                            const frac = t - i;
                            group.userData.packet.position.lerpVectors(pts[i], pts[i + 1], frac);
                        }
                        if (group.userData.nodes) {
                            group.userData.nodes.forEach((n, idx) => {
                                n.rotation.x += 0.012;
                                n.rotation.y += 0.015;
                                n.position.y += Math.sin(time * 2.5 + idx) * 0.0018;
                            });
                        }
                    }
                },
                {
                    id: 'cat3d-chatbot',
                    color: 0x10b981,
                    accentColor: 0x38bdf8,
                    build: (group) => {
                        // Layered 3D Chat Bubble Core
                        const body = new THREE.Mesh(
                            new THREE.BoxGeometry(1.55, 1.05, 0.5),
                            new THREE.MeshStandardMaterial({ color: 0x059669, metalness: 0.65, roughness: 0.22, emissive: 0x065f46, emissiveIntensity: 0.35 })
                        );
                        group.add(body);

                        const tail = new THREE.Mesh(
                            new THREE.ConeGeometry(0.28, 0.48, 4),
                            new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.6, roughness: 0.25 })
                        );
                        tail.position.set(-0.48, -0.66, 0);
                        tail.rotation.z = Math.PI + 0.35;
                        group.add(tail);

                        // Animated typing dots inside chat bubble
                        const dots = [];
                        for (let i = -1; i <= 1; i++) {
                            const d = new THREE.Mesh(
                                new THREE.SphereGeometry(0.11, 14, 14),
                                new THREE.MeshBasicMaterial({ color: 0xffffff })
                            );
                            d.position.set(i * 0.36, 0.02, 0.3);
                            group.add(d);
                            dots.push(d);
                        }
                        group.userData.dots = dots;

                        // Acoustic Signal Rings
                        const waves = [];
                        for (let i = 0; i < 2; i++) {
                            const w = new THREE.Mesh(
                                new THREE.TorusGeometry(1.18 + i * 0.26, 0.018, 12, 48),
                                new THREE.MeshBasicMaterial({ color: i === 0 ? 0x34d399 : 0x38bdf8, transparent: true, opacity: 0.65 - i * 0.2 })
                            );
                            w.rotation.y = i === 0 ? 0.25 : -0.25;
                            group.add(w);
                            waves.push(w);
                        }
                        group.userData.waves = waves;
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y = Math.sin(time * 0.9) * (isHovered ? 0.55 : 0.32);
                        group.rotation.x = Math.cos(time * 0.7) * 0.1;
                        if (group.userData.dots) {
                            group.userData.dots.forEach((d, idx) => {
                                d.position.y = 0.02 + Math.sin(time * 5 + idx * 0.85) * 0.1;
                            });
                        }
                        if (group.userData.waves) {
                            group.userData.waves.forEach((w, idx) => {
                                w.rotation.z += (idx === 0 ? 0.015 : -0.012) * (isHovered ? 2.2 : 1);
                                const s = 0.95 + Math.sin(time * 2.5 + idx) * 0.08;
                                w.scale.setScalar(s);
                            });
                        }
                    }
                },
                {
                    id: 'cat3d-content',
                    color: 0xec4899,
                    accentColor: 0x8b5cf6,
                    build: (group) => {
                        // Floating Crystal Prism
                        const prism = new THREE.Mesh(
                            new THREE.OctahedronGeometry(0.82, 0),
                            new THREE.MeshStandardMaterial({ color: 0xdb2777, metalness: 0.8, roughness: 0.16, emissive: 0x831843, emissiveIntensity: 0.45 })
                        );
                        group.add(prism);
                        group.userData.prism = prism;

                        const prismWire = new THREE.Mesh(
                            new THREE.OctahedronGeometry(1.02, 0),
                            new THREE.MeshBasicMaterial({ color: 0xf472b6, wireframe: true, transparent: true, opacity: 0.55 })
                        );
                        group.add(prismWire);

                        // Orbiting Media Frame Planes
                        const frames = new THREE.Group();
                        group.add(frames);
                        group.userData.frames = frames;
                        for (let i = 0; i < 4; i++) {
                            const a = (i / 4) * Math.PI * 2;
                            const card = new THREE.Mesh(
                                new THREE.BoxGeometry(0.42, 0.56, 0.05),
                                new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x8b5cf6 : 0x38bdf8, metalness: 0.5, roughness: 0.25, transparent: true, opacity: 0.85 })
                            );
                            card.position.set(Math.cos(a) * 1.32, Math.sin(a * 2) * 0.18, Math.sin(a) * 1.32);
                            card.lookAt(0, 0, 0);
                            frames.add(card);
                        }
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.042 : 0.013;
                        if (group.userData.prism) {
                            group.userData.prism.rotation.x += 0.012;
                        }
                        if (group.userData.frames) {
                            group.userData.frames.rotation.y -= isHovered ? 0.03 : 0.01;
                            group.userData.frames.rotation.z = Math.sin(time * 0.9) * 0.15;
                        }
                    }
                },
                {
                    id: 'cat3d-leads',
                    color: 0x06b6d4,
                    accentColor: 0x10b981,
                    build: (group) => {
                        // Holographic Funnel / Radar Cones
                        const funnel = new THREE.Mesh(
                            new THREE.ConeGeometry(1.05, 1.35, 18, 1, true),
                            new THREE.MeshBasicMaterial({ color: 0x06b6d4, wireframe: true, transparent: true, opacity: 0.72 })
                        );
                        funnel.rotation.x = Math.PI;
                        funnel.position.y = 0.05;
                        group.add(funnel);

                        // Top Radar Target Ring
                        const ring = new THREE.Mesh(
                            new THREE.TorusGeometry(1.12, 0.025, 16, 48),
                            new THREE.MeshBasicMaterial({ color: 0x22d3ee })
                        );
                        ring.rotation.x = Math.PI / 2;
                        ring.position.y = 0.72;
                        group.add(ring);

                        // Falling / Captured Lead Spheres
                        const beads = [];
                        for (let i = 0; i < 4; i++) {
                            const b = new THREE.Mesh(
                                new THREE.SphereGeometry(0.11, 12, 12),
                                new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x10b981 : 0x38bdf8, emissive: 0x06b6d4, emissiveIntensity: 0.45 })
                            );
                            group.add(b);
                            beads.push(b);
                        }
                        group.userData.beads = beads;

                        // Output Core Crystal
                        const out = new THREE.Mesh(
                            new THREE.OctahedronGeometry(0.28, 0),
                            new THREE.MeshBasicMaterial({ color: 0x10b981 })
                        );
                        out.position.y = -0.88;
                        group.add(out);
                        group.userData.out = out;
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.045 : 0.015;
                        group.rotation.x = 0.25;
                        if (group.userData.beads) {
                            group.userData.beads.forEach((b, idx) => {
                                const cycle = (time * (isHovered ? 1.1 : 0.65) + idx * 0.25) % 1;
                                const radius = (1 - cycle) * 0.95;
                                const angle = time * 1.8 + idx * (Math.PI / 2);
                                b.position.set(Math.cos(angle) * radius, 0.75 - cycle * 1.5, Math.sin(angle) * radius);
                            });
                        }
                        if (group.userData.out) {
                            group.userData.out.rotation.y -= 0.05;
                        }
                    }
                },
                {
                    id: 'cat3d-saas',
                    color: 0x6366f1,
                    accentColor: 0x38bdf8,
                    build: (group) => {
                        // Stacked Isometric SaaS Glass Slabs
                        const slabs = [];
                        const slabColors = [0x4f46e5, 0x6366f1, 0x8b5cf6];
                        for (let i = 0; i < 3; i++) {
                            const slab = new THREE.Mesh(
                                new THREE.BoxGeometry(1.55 - i * 0.22, 0.22, 1.55 - i * 0.22),
                                new THREE.MeshStandardMaterial({ color: slabColors[i], metalness: 0.78, roughness: 0.18, emissive: slabColors[i], emissiveIntensity: 0.25 })
                            );
                            slab.position.y = (i - 1) * 0.5;
                            group.add(slab);
                            slabs.push(slab);
                        }
                        group.userData.slabs = slabs;

                        // Orbiting API Ring
                        const apiRing = new THREE.Mesh(
                            new THREE.TorusGeometry(1.42, 0.02, 16, 64),
                            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
                        );
                        apiRing.rotation.x = Math.PI / 2.2;
                        group.add(apiRing);
                        group.userData.apiRing = apiRing;
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.04 : 0.012;
                        group.rotation.x = 0.35;
                        if (group.userData.slabs) {
                            group.userData.slabs.forEach((s, idx) => {
                                s.position.y = (idx - 1) * 0.48 + Math.sin(time * 2.2 + idx * 0.9) * (isHovered ? 0.1 : 0.05);
                            });
                        }
                        if (group.userData.apiRing) {
                            group.userData.apiRing.rotation.z += isHovered ? 0.05 : 0.018;
                        }
                    }
                },
                /* ── SECTION 04: READY-TO-ORDER AI & AUTOMATION STORE (9 INTERACTIVE 3D MODELS) ── */
                {
                    id: 'ai3d-support',
                    color: 0x7c3aed,
                    accentColor: 0x10b981,
                    build: (group) => {
                        const shield = new THREE.Mesh(
                            new THREE.TorusGeometry(0.92, 0.09, 16, 48, Math.PI * 1.25),
                            new THREE.MeshStandardMaterial({ color: 0x7c3aed, metalness: 0.78, roughness: 0.18, emissive: 0x4c1d95, emissiveIntensity: 0.35 })
                        );
                        shield.rotation.z = -Math.PI * 0.125;
                        group.add(shield);

                        const earGeo = new THREE.BoxGeometry(0.28, 0.56, 0.42);
                        const earMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.85, roughness: 0.2 });
                        const earL = new THREE.Mesh(earGeo, earMat); earL.position.set(-0.92, -0.1, 0); group.add(earL);
                        const earR = new THREE.Mesh(earGeo, earMat); earR.position.set(0.92, -0.1, 0); group.add(earR);

                        const core = new THREE.Mesh(
                            new THREE.SphereGeometry(0.46, 20, 20),
                            new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: true })
                        );
                        group.add(core);
                        group.userData.core = core;

                        const pulse = new THREE.Mesh(
                            new THREE.TorusGeometry(1.28, 0.018, 12, 48),
                            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
                        );
                        pulse.rotation.x = Math.PI / 2.2;
                        group.add(pulse);
                        group.userData.pulse = pulse;
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.042 : 0.014;
                        if (group.userData.core) group.userData.core.rotation.y -= 0.025;
                        if (group.userData.pulse) {
                            const s = 0.92 + Math.sin(time * 3) * (isHovered ? 0.14 : 0.07);
                            group.userData.pulse.scale.setScalar(s);
                        }
                    }
                },
                {
                    id: 'ai3d-lead-qual',
                    color: 0x06b6d4,
                    accentColor: 0x7c3aed,
                    build: (group) => {
                        const r1 = new THREE.Mesh(
                            new THREE.TorusGeometry(1.12, 0.045, 16, 48),
                            new THREE.MeshStandardMaterial({ color: 0x06b6d4, metalness: 0.7, roughness: 0.2 })
                        );
                        group.add(r1);
                        const r2 = new THREE.Mesh(
                            new THREE.TorusGeometry(0.72, 0.035, 16, 48),
                            new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.85 })
                        );
                        group.add(r2);
                        group.userData.r2 = r2;

                        const target = new THREE.Mesh(
                            new THREE.OctahedronGeometry(0.38, 0),
                            new THREE.MeshStandardMaterial({ color: 0x22d3ee, metalness: 0.8, roughness: 0.15, emissive: 0x0891b2, emissiveIntensity: 0.5 })
                        );
                        group.add(target);
                        group.userData.target = target;

                        const barMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
                        [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach(a => {
                            const tickMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.045), barMat);
                            tickMesh.position.set(Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0);
                            tickMesh.rotation.z = a;
                            group.add(tickMesh);
                        });
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y = Math.sin(time * 0.9) * (isHovered ? 0.65 : 0.38);
                        if (group.userData.r2) group.userData.r2.rotation.x += isHovered ? 0.05 : 0.02;
                        if (group.userData.target) {
                            group.userData.target.rotation.y += isHovered ? 0.08 : 0.03;
                            group.userData.target.scale.setScalar(1 + Math.sin(time * 4) * 0.1);
                        }
                    }
                },
                {
                    id: 'ai3d-n8n-suite',
                    color: 0xf97316,
                    accentColor: 0x6366f1,
                    build: (group) => {
                        const gearMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.78, roughness: 0.22, emissive: 0x9a3412, emissiveIntensity: 0.3 });
                        const hub = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.16, 12, 12), gearMat);
                        group.add(hub);
                        group.userData.hub = hub;

                        const mini = new THREE.Mesh(
                            new THREE.TorusGeometry(0.42, 0.1, 10, 10),
                            new THREE.MeshStandardMaterial({ color: 0x6366f1, metalness: 0.8, roughness: 0.2 })
                        );
                        mini.position.set(0.92, 0.56, 0.1);
                        group.add(mini);
                        group.userData.mini = mini;

                        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
                        orb.position.set(-0.92, -0.5, 0.2);
                        group.add(orb);
                        group.userData.orb = orb;
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y = Math.sin(time * 0.8) * 0.32;
                        const sp = isHovered ? 0.05 : 0.018;
                        if (group.userData.hub) group.userData.hub.rotation.z += sp;
                        if (group.userData.mini) group.userData.mini.rotation.z -= sp * 1.45;
                        if (group.userData.orb) {
                            group.userData.orb.position.x = Math.cos(time * 2.2) * 1.1;
                            group.userData.orb.position.y = Math.sin(time * 2.2) * 0.65;
                        }
                    }
                },
                {
                    id: 'ai3d-sales-agent',
                    color: 0x8b5cf6,
                    accentColor: 0x38bdf8,
                    build: (group) => {
                        const cone = new THREE.Mesh(
                            new THREE.ConeGeometry(0.48, 1.38, 6),
                            new THREE.MeshStandardMaterial({ color: 0x7c3aed, metalness: 0.8, roughness: 0.16, emissive: 0x4c1d95, emissiveIntensity: 0.45 })
                        );
                        cone.position.y = 0.12;
                        group.add(cone);

                        const wire = new THREE.Mesh(
                            new THREE.ConeGeometry(0.62, 1.6, 6),
                            new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.55 })
                        );
                        wire.position.y = 0.12;
                        group.add(wire);

                        const rings = [];
                        for (let i = 0; i < 2; i++) {
                            const rg = new THREE.Mesh(
                                new THREE.TorusGeometry(0.55 + i * 0.32, 0.022, 12, 48),
                                new THREE.MeshBasicMaterial({ color: i === 0 ? 0xf59e0b : 0x38bdf8, transparent: true, opacity: 0.72 })
                            );
                            rg.rotation.x = Math.PI / 2;
                            rg.position.y = -0.58 - i * 0.2;
                            group.add(rg);
                            rings.push(rg);
                        }
                        group.userData.rings = rings;
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.048 : 0.015;
                        group.rotation.z = -0.32;
                        group.position.y = Math.sin(time * 2.8) * (isHovered ? 0.14 : 0.07);
                        if (group.userData.rings) {
                            group.userData.rings.forEach((rg, idx) => {
                                rg.scale.setScalar(0.92 + Math.sin(time * 4 + idx) * 0.12);
                            });
                        }
                    }
                },
                {
                    id: 'ai3d-content-auto',
                    color: 0xec4899,
                    accentColor: 0x8b5cf6,
                    build: (group) => {
                        const cards = [];
                        const colors = [0xec4899, 0x8b5cf6, 0x38bdf8, 0x10b981, 0xf59e0b];
                        for (let i = 0; i < 5; i++) {
                            const a = (i / 5) * Math.PI * 2;
                            const c = new THREE.Mesh(
                                new THREE.BoxGeometry(0.54, 0.72, 0.06),
                                new THREE.MeshStandardMaterial({ color: colors[i], metalness: 0.55, roughness: 0.22, emissive: colors[i], emissiveIntensity: 0.25 })
                            );
                            c.position.set(Math.cos(a) * 1.05, Math.sin(a * 2) * 0.14, Math.sin(a) * 1.05);
                            c.lookAt(0, 0, 0);
                            group.add(c);
                            cards.push(c);
                        }
                        group.userData.cards = cards;

                        const center = new THREE.Mesh(
                            new THREE.OctahedronGeometry(0.32, 0),
                            new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true })
                        );
                        group.add(center);
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.045 : 0.015;
                        group.rotation.x = 0.22 + Math.sin(time * 0.8) * 0.08;
                    }
                },
                {
                    id: 'ai3d-booking',
                    color: 0x10b981,
                    accentColor: 0x38bdf8,
                    build: (group) => {
                        const plate = new THREE.Mesh(
                            new THREE.BoxGeometry(1.72, 1.32, 0.14),
                            new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.22 })
                        );
                        group.add(plate);

                        const header = new THREE.Mesh(
                            new THREE.BoxGeometry(1.72, 0.28, 0.18),
                            new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.65, roughness: 0.2 })
                        );
                        header.position.y = 0.52;
                        group.add(header);

                        const slots = [];
                        for (let r = 0; r < 2; r++) {
                            for (let c = 0; c < 4; c++) {
                                const isActive = r === 0 && c === 2;
                                const s = new THREE.Mesh(
                                    new THREE.BoxGeometry(0.26, 0.26, 0.1),
                                    new THREE.MeshStandardMaterial({ color: isActive ? 0x38bdf8 : 0x475569, emissive: isActive ? 0x0284c7 : 0x000000, emissiveIntensity: isActive ? 0.8 : 0 })
                                );
                                s.position.set((c - 1.5) * 0.36, 0.08 - r * 0.38, 0.1);
                                group.add(s);
                                if (isActive) group.userData.activeSlot = s;
                                slots.push(s);
                            }
                        }
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y = Math.sin(time * 0.9) * (isHovered ? 0.55 : 0.3);
                        group.rotation.x = 0.12;
                        if (group.userData.activeSlot) {
                            group.userData.activeSlot.position.z = 0.14 + Math.abs(Math.sin(time * 4)) * (isHovered ? 0.2 : 0.1);
                        }
                    }
                },
                {
                    id: 'ai3d-rag',
                    color: 0x6366f1,
                    accentColor: 0x38bdf8,
                    build: (group) => {
                        const docs = [];
                        for (let i = 0; i < 4; i++) {
                            const d = new THREE.Mesh(
                                new THREE.BoxGeometry(1.38, 0.12, 1.05),
                                new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x6366f1 : 0x8b5cf6, metalness: 0.72, roughness: 0.22, transparent: true, opacity: 0.88 })
                            );
                            d.position.y = (i - 1.5) * 0.34;
                            group.add(d);
                            docs.push(d);
                        }
                        group.userData.docs = docs;

                        const beam = new THREE.Mesh(
                            new THREE.CylinderGeometry(0.06, 0.35, 1.65, 16, 1, true),
                            new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.65 })
                        );
                        group.add(beam);
                        group.userData.beam = beam;
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.038 : 0.012;
                        group.rotation.x = 0.35;
                        if (group.userData.docs) {
                            group.userData.docs.forEach((d, idx) => {
                                d.position.y = (idx - 1.5) * (isHovered ? 0.42 : 0.32) + Math.sin(time * 2.5 + idx) * 0.04;
                            });
                        }
                        if (group.userData.beam) group.userData.beam.rotation.y -= 0.04;
                    }
                },
                {
                    id: 'ai3d-invoice',
                    color: 0xf59e0b,
                    accentColor: 0x10b981,
                    build: (group) => {
                        const cube = new THREE.Mesh(
                            new THREE.BoxGeometry(1.05, 1.35, 0.28),
                            new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.8, roughness: 0.2 })
                        );
                        group.add(cube);

                        const lineMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
                        for (let i = 0; i < 4; i++) {
                            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.68 - (i === 3 ? 0.25 : 0), 0.08, 0.06), lineMat);
                            bar.position.set(i === 3 ? -0.12 : 0, 0.38 - i * 0.25, 0.16);
                            group.add(bar);
                        }

                        const ring = new THREE.Mesh(
                            new THREE.TorusGeometry(1.08, 0.045, 16, 48),
                            new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.75, roughness: 0.18, emissive: 0x065f46, emissiveIntensity: 0.35 })
                        );
                        ring.rotation.x = Math.PI / 2.2;
                        group.add(ring);
                        group.userData.ring = ring;
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.04 : 0.012;
                        if (group.userData.ring) {
                            group.userData.ring.rotation.z += isHovered ? 0.05 : 0.02;
                        }
                    }
                },
                {
                    id: 'ai3d-multi-agent',
                    color: 0x7c3aed,
                    accentColor: 0xf97316,
                    build: (group) => {
                        const center = new THREE.Mesh(
                            new THREE.DodecahedronGeometry(0.55, 0),
                            new THREE.MeshStandardMaterial({ color: 0x7c3aed, metalness: 0.85, roughness: 0.15, emissive: 0x5b21b6, emissiveIntensity: 0.5 })
                        );
                        group.add(center);

                        const sats = [];
                        const satColors = [0x38bdf8, 0x10b981, 0xf97316, 0xec4899, 0xeab308];
                        for (let i = 0; i < 5; i++) {
                            const s = new THREE.Mesh(
                                new THREE.OctahedronGeometry(0.22, 0),
                                new THREE.MeshStandardMaterial({ color: satColors[i], metalness: 0.75, roughness: 0.18, emissive: satColors[i], emissiveIntensity: 0.35 })
                            );
                            group.add(s);
                            sats.push(s);
                        }
                        group.userData.sats = sats;

                        const halo = new THREE.Mesh(
                            new THREE.TorusGeometry(1.32, 0.016, 12, 64),
                            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
                        );
                        halo.rotation.x = Math.PI / 2;
                        group.add(halo);
                    },
                    tick: (group, isHovered, time) => {
                        group.rotation.y += isHovered ? 0.04 : 0.013;
                        group.rotation.x = 0.28;
                        if (group.userData.sats) {
                            group.userData.sats.forEach((s, idx) => {
                                const a = time * (isHovered ? 1.8 : 0.85) + (idx / 5) * Math.PI * 2;
                                s.position.set(Math.cos(a) * 1.25, Math.sin(a * 2) * 0.32, Math.sin(a) * 1.25);
                                s.rotation.y += 0.05;
                            });
                        }
                    }
                }
            ];

            const activeItems = [];
            aiConfigs.forEach(cfg => {
                const canvas = document.getElementById(cfg.id);
                if (!canvas) return;
                const ctx2d = canvas.getContext('2d');
                if (!ctx2d) return;

                const parentCard = canvas.closest('.cat-card') || canvas.closest('.ai-agent-card');
                const state = {
                    cfg,
                    canvas,
                    ctx2d,
                    isHovered: false,
                    targetTiltX: 0,
                    targetTiltY: 0,
                    currentTiltX: 0,
                    currentTiltY: 0,
                    scene: new THREE.Scene(),
                    camera: new THREE.PerspectiveCamera(45, 1.5, 0.1, 100),
                    group: new THREE.Group(),
                    width: 260,
                    height: 120
                };
                state.camera.position.z = 4.3;
                state.scene.add(state.group);
                cfg.build(state.group);

                const light1 = new THREE.PointLight(cfg.color, 3.6, 12);
                light1.position.set(2.5, 3.5, 3.5);
                state.scene.add(light1);

                const light2 = new THREE.PointLight(cfg.accentColor, 2.2, 12);
                light2.position.set(-2.5, -2.5, 2.5);
                state.scene.add(light2);

                state.scene.add(new THREE.AmbientLight(0x1e293b, 1.8));

                if (parentCard) {
                    parentCard.addEventListener('mouseenter', () => { state.isHovered = true; });
                    parentCard.addEventListener('mousemove', (e) => {
                        const rect = parentCard.getBoundingClientRect();
                        state.targetTiltX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.6;
                        state.targetTiltY = -((e.clientY - rect.top) / rect.height - 0.5) * 0.6;
                    });
                    parentCard.addEventListener('mouseleave', () => {
                        state.isHovered = false;
                        state.targetTiltX = 0;
                        state.targetTiltY = 0;
                    });
                }

                activeItems.push(state);
            });

            if (!activeItems.length) return;

            // One single shared offscreen WebGL renderer for ALL new AI/Automation 3D models
            const sharedRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            sharedRenderer.setPixelRatio(dpr);

            function resizeAll() {
                activeItems.forEach(item => {
                    if (!item.canvas.parentElement) return;
                    const rect = item.canvas.parentElement.getBoundingClientRect();
                    const w = Math.max(120, Math.round(rect.width || 260));
                    const h = Math.max(90, Math.round(rect.height || 120));
                    item.width = w;
                    item.height = h;
                    item.canvas.width = Math.round(w * dpr);
                    item.canvas.height = Math.round(h * dpr);
                    item.camera.aspect = w / h;
                    item.camera.updateProjectionMatrix();
                });
            }
            resizeAll();
            window.addEventListener('resize', resizeAll);

            const clock = new THREE.Clock();
            function renderLoop() {
                requestAnimationFrame(renderLoop);
                const time = clock.getElapsedTime();

                activeItems.forEach(item => {
                    // Skip hidden/filtered cards for peak performance
                    if (!item.canvas.offsetParent) return;

                    item.currentTiltX += (item.targetTiltX - item.currentTiltX) * 0.1;
                    item.currentTiltY += (item.targetTiltY - item.currentTiltY) * 0.1;
                    item.group.rotation.x += item.currentTiltY * 0.05;
                    item.group.rotation.y += item.currentTiltX * 0.05;

                    item.cfg.tick(item.group, item.isHovered, time);

                    sharedRenderer.setSize(item.width, item.height, false);
                    sharedRenderer.render(item.scene, item.camera);

                    item.ctx2d.clearRect(0, 0, item.canvas.width, item.canvas.height);
                    item.ctx2d.drawImage(sharedRenderer.domElement, 0, 0, item.canvas.width, item.canvas.height);
                });
            }
            renderLoop();
        }

        /* ── 3D PACKAGES ULTRA-DETAILED MODELS ENGINE ── */
        function initPackage3DModels() {
            if (typeof THREE === 'undefined') return;

            const pkgConfigs = [
                {
                    id: 'pkg3d-starter',
                    color: 0x38bdf8,
                    accentColor: 0x60a5fa,
                    build: (group) => {
                        // 1. Specular Prism Octahedron
                        const core = new THREE.Mesh(
                            new THREE.OctahedronGeometry(0.75, 0),
                            new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.15 })
                        );
                        group.add(core);
                        group.userData.core = core;

                        // 2. Neon Wireframe Outer Tetra-Cage
                        const cage = new THREE.Mesh(
                            new THREE.OctahedronGeometry(0.92, 0),
                            new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.55 })
                        );
                        group.add(cage);
                        group.userData.cage = cage;

                        // 3. Orbiting Data Beacon Node
                        const node = new THREE.Mesh(
                            new THREE.SphereGeometry(0.08, 12, 12),
                            new THREE.MeshBasicMaterial({ color: 0x60a5fa })
                        );
                        group.add(node);
                        group.userData.node = node;

                        // 4. Orbital Track
                        const track = new THREE.Mesh(
                            new THREE.TorusGeometry(1.15, 0.012, 16, 48),
                            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })
                        );
                        track.rotation.x = Math.PI / 3;
                        group.add(track);
                        group.userData.track = track;
                    },
                    tick: (group, isHovered, time) => {
                        const speed = isHovered ? 0.04 : 0.012;
                        if (group.userData.core) {
                            group.userData.core.rotation.y += speed;
                            group.userData.core.rotation.x += speed * 0.5;
                        }
                        if (group.userData.cage) {
                            group.userData.cage.rotation.y -= speed * 0.8;
                        }
                        if (group.userData.node) {
                            const a = time * (isHovered ? 4.0 : 1.5);
                            group.userData.node.position.set(Math.cos(a) * 1.15, Math.sin(a) * 0.55, Math.sin(a) * 0.8);
                        }
                        const pulse = 1 + (isHovered ? Math.sin(time * 6) * 0.06 : 0);
                        group.scale.set(pulse, pulse, pulse);
                    }
                },
                {
                    id: 'pkg3d-mid',
                    color: 0x3b82f6,
                    accentColor: 0x93c5fd,
                    build: (group) => {
                        // 1. Dynamic Dodecahedron Core
                        const core = new THREE.Mesh(
                            new THREE.DodecahedronGeometry(0.65, 0),
                            new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.95, roughness: 0.1 })
                        );
                        group.add(core);
                        group.userData.core = core;

                        // 2. Pulsing Inner Energy Sphere
                        const inner = new THREE.Mesh(
                            new THREE.SphereGeometry(0.35, 16, 16),
                            new THREE.MeshBasicMaterial({ color: 0x3b82f6, wireframe: true, transparent: true, opacity: 0.8 })
                        );
                        group.add(inner);
                        group.userData.inner = inner;

                        // 3. Dual Crossed Gimbal Rings
                        const ring1 = new THREE.Mesh(
                            new THREE.TorusGeometry(1.05, 0.015, 16, 48),
                            new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.6 })
                        );
                        group.add(ring1);
                        group.userData.ring1 = ring1;

                        const ring2 = new THREE.Mesh(
                            new THREE.TorusGeometry(1.2, 0.015, 16, 48),
                            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 })
                        );
                        ring2.rotation.x = Math.PI / 2;
                        group.add(ring2);
                        group.userData.ring2 = ring2;
                    },
                    tick: (group, isHovered, time) => {
                        const speed = isHovered ? 0.05 : 0.015;
                        if (group.userData.core) {
                            group.userData.core.rotation.y += speed;
                            group.userData.core.rotation.z += speed * 0.6;
                        }
                        if (group.userData.inner) {
                            const s = 1 + Math.sin(time * (isHovered ? 8 : 3)) * 0.15;
                            group.userData.inner.scale.set(s, s, s);
                        }
                        if (group.userData.ring1) group.userData.ring1.rotation.z += speed * 1.2;
                        if (group.userData.ring2) group.userData.ring2.rotation.y -= speed * 1.4;
                        const pulse = 1 + (isHovered ? Math.sin(time * 6) * 0.08 : 0);
                        group.scale.set(pulse, pulse, pulse);
                    }
                },
                {
                    id: 'pkg3d-premium',
                    color: 0xec4899,
                    accentColor: 0xa855f7,
                    build: (group) => {
                        // 1. Cybernetic Torus Knot Hyperstructure
                        const knot = new THREE.Mesh(
                            new THREE.TorusKnotGeometry(0.52, 0.15, 80, 16, 2, 3),
                            new THREE.MeshStandardMaterial({ color: 0x1e1b4b, metalness: 0.92, roughness: 0.15 })
                        );
                        group.add(knot);
                        group.userData.knot = knot;

                        // 2. Wireframe Crown Shell
                        const shell = new THREE.Mesh(
                            new THREE.TorusKnotGeometry(0.54, 0.16, 40, 8, 2, 3),
                            new THREE.MeshBasicMaterial({ color: 0xa855f7, wireframe: true, transparent: true, opacity: 0.45 })
                        );
                        group.add(shell);
                        group.userData.shell = shell;

                        // 3. Orbiting Power Crystals
                        const satGroup = new THREE.Group();
                        for (let i = 0; i < 3; i++) {
                            const sat = new THREE.Mesh(
                                new THREE.OctahedronGeometry(0.09, 0),
                                new THREE.MeshBasicMaterial({ color: 0xf43f5e })
                            );
                            const a = (i / 3) * Math.PI * 2;
                            sat.position.set(Math.cos(a) * 1.2, Math.sin(a) * 0.4, Math.sin(a) * 1.2);
                            satGroup.add(sat);
                        }
                        group.add(satGroup);
                        group.userData.satGroup = satGroup;
                    },
                    tick: (group, isHovered, time) => {
                        const speed = isHovered ? 0.045 : 0.016;
                        if (group.userData.knot) {
                            group.userData.knot.rotation.y += speed;
                            group.userData.knot.rotation.x += speed * 0.7;
                        }
                        if (group.userData.shell) {
                            group.userData.shell.rotation.y += speed;
                            group.userData.shell.rotation.x += speed * 0.7;
                        }
                        if (group.userData.satGroup) {
                            group.userData.satGroup.rotation.y -= speed * (isHovered ? 3.0 : 1.5);
                        }
                        const pulse = 1 + (isHovered ? Math.sin(time * 6) * 0.08 : 0);
                        group.scale.set(pulse, pulse, pulse);
                    }
                }
            ];

            pkgConfigs.forEach(cfg => {
                const canvas = document.getElementById(cfg.id);
                if (!canvas) return;

                const parentCard = canvas.closest('.price-card');
                let isHovered = false;
                let targetTiltX = 0, targetTiltY = 0;
                let currentTiltX = 0, currentTiltY = 0;

                if (parentCard) {
                    parentCard.addEventListener('mouseenter', () => { isHovered = true; });
                    parentCard.addEventListener('mousemove', (e) => {
                        const rect = parentCard.getBoundingClientRect();
                        targetTiltX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.5;
                        targetTiltY = -((e.clientY - rect.top) / rect.height - 0.5) * 0.5;
                    });
                    parentCard.addEventListener('mouseleave', () => {
                        isHovered = false;
                        targetTiltX = 0;
                        targetTiltY = 0;
                    });
                }

                const scene = new THREE.Scene();
                const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
                camera.position.z = 4.0;

                const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
                renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

                const group = new THREE.Group();
                scene.add(group);
                cfg.build(group);

                const light1 = new THREE.PointLight(cfg.color, 3.5, 10);
                light1.position.set(2, 3, 3);
                scene.add(light1);

                const light2 = new THREE.PointLight(cfg.accentColor, 2.0, 10);
                light2.position.set(-2, -2, 2);
                scene.add(light2);

                const amb = new THREE.AmbientLight(0x1e293b, 1.8);
                scene.add(amb);

                function resize() {
                    if (!canvas.parentElement) return;
                    const rect = canvas.parentElement.getBoundingClientRect();
                    const w = rect.width || 200;
                    const h = rect.height || 130;
                    camera.aspect = w / h;
                    camera.updateProjectionMatrix();
                    renderer.setSize(w, h, false);
                }
                resize();
                window.addEventListener('resize', resize);

                let clock = new THREE.Clock();
                function render() {
                    requestAnimationFrame(render);
                    const time = clock.getElapsedTime();

                    currentTiltX += (targetTiltX - currentTiltX) * 0.1;
                    currentTiltY += (targetTiltY - currentTiltY) * 0.1;
                    group.rotation.x += currentTiltY * 0.04;
                    group.rotation.y += currentTiltX * 0.04;

                    cfg.tick(group, isHovered, time);
                    renderer.render(scene, camera);
                }
                render();
            });
        }

