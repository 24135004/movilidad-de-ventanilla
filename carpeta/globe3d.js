(function () {
    'use strict';

    window.initUNACGlobe = function (containerId, opts) {
        var container = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
        if (!container || typeof THREE === 'undefined') return null;

        opts = opts || {};
        var draggable = opts.draggable !== false;
        var ACC = 0x00E5FF;

        container.innerHTML = '';

        var width = container.clientWidth || 340;
        var height = container.clientHeight || 300;
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        var scene = new THREE.Scene();
        var camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
        camera.position.z = opts.cameraZ || 152;

        var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        container.appendChild(renderer.domElement);

        var root = new THREE.Group();
        root.rotation.x = 0.35;
        scene.add(root);

        var globe = new THREE.Mesh(
            new THREE.IcosahedronGeometry(35, 2),
            new THREE.MeshBasicMaterial({ color: ACC, wireframe: true, transparent: true, opacity: 0.20 })
        );
        globe.add(new THREE.Points(
            new THREE.IcosahedronGeometry(35.5, 2),
            new THREE.PointsMaterial({ color: 0xffffff, size: 0.72, transparent: true, opacity: 0.58 })
        ));
        root.add(globe);
        root.add(new THREE.Mesh(
            new THREE.SphereGeometry(33.6, 32, 32),
            new THREE.MeshBasicMaterial({ color: 0x03141a, transparent: true, opacity: 0.86 })
        ));

        function lonLatToVec(lat, lon, r) {
            var phi = (90 - lat) * Math.PI / 180;
            var th = (lon + 180) * Math.PI / 180;
            return new THREE.Vector3(
                -r * Math.sin(phi) * Math.cos(th),
                r * Math.cos(phi),
                r * Math.sin(phi) * Math.sin(th)
            );
        }

        var start = lonLatToVec(-8, -95, 35.6);
        var end = lonLatToVec(18, -40, 35.6);
        var mid = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(52);
        var curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        root.add(new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)),
            new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
        ));

        var nodes = [];
        [start, end].forEach(function (p, i) {
            var n = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 16), new THREE.MeshBasicMaterial({ color: ACC }));
            n.position.copy(p);
            var halo = new THREE.Mesh(
                new THREE.RingGeometry(2, 2.55, 32),
                new THREE.MeshBasicMaterial({ color: ACC, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
            );
            halo.position.copy(p);
            halo.lookAt(p.clone().multiplyScalar(2));
            root.add(n);
            root.add(halo);
            nodes.push({ halo: halo, off: i * 1.5 });
        });

        var runner = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        root.add(runner);

        function makeBus() {
            var g = new THREE.Group();
            var lineMat = new THREE.LineBasicMaterial({ color: ACC, transparent: true, opacity: 0.95 });
            var fillMat = new THREE.MeshBasicMaterial({ color: ACC, transparent: true, opacity: 0.14 });
            function box(w, h, d, x, y, z, fill) {
                var geo = new THREE.BoxGeometry(w, h, d);
                var m = new THREE.Mesh(geo, fill || fillMat);
                m.position.set(x, y, z);
                var e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), lineMat);
                e.position.copy(m.position);
                g.add(m);
                g.add(e);
            }
            box(11, 4.2, 4.4, 0, 0, 0);
            box(9.6, 1.5, 4.6, -0.2, 0.8, 0, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22 }));
            box(0.6, 1.6, 4.0, 5.55, 0.5, 0, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
            [[-3.5, 2.4], [3.5, 2.4], [-3.5, -2.4], [3.5, -2.4]].forEach(function (p) {
                var w = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.95, 0.95, 0.8, 12),
                    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.62 })
                );
                w.rotation.x = Math.PI / 2;
                w.position.set(p[0], -2.1, p[1]);
                g.add(w);
            });
            return g;
        }

        function makeRing(r, tz, op) {
            var ring = new THREE.Mesh(
                new THREE.TorusGeometry(r, 0.12, 8, 160),
                new THREE.MeshBasicMaterial({ color: ACC, transparent: true, opacity: op })
            );
            ring.rotation.set(Math.PI / 2, 0, tz);
            return ring;
        }

        root.add(makeRing(55, 0.25, 0.36));
        root.add(makeRing(66, -0.45, 0.24));

        var buses = [];
        [[55, 0.25, 0.012, 0], [66, -0.45, -0.009, 2.4]].forEach(function (c) {
            var pivot = new THREE.Group();
            pivot.rotation.z = c[1];
            var bus = makeBus();
            bus.position.x = c[0];
            bus.rotation.y = Math.PI / 2;
            bus.scale.setScalar(0.62);
            pivot.add(bus);
            pivot.rotation.y = c[3];
            root.add(pivot);
            buses.push({ pivot: pivot, speed: c[2] });
        });

        function wire(geo, size, color) {
            var m = new THREE.LineSegments(
                new THREE.EdgesGeometry(geo),
                new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: 0.9 })
            );
            m.scale.setScalar(size);
            return m;
        }

        var orbiters = [];
        [
            { mesh: wire(new THREE.OctahedronGeometry(1), 4.2, 0xffffff), r: 78, tilt: 0.7, sp: 0.011, ph: 0 },
            { mesh: wire(new THREE.TorusKnotGeometry(1, 0.28, 60, 8), 3.4, ACC), r: 84, tilt: -0.9, sp: -0.008, ph: 2 },
            { mesh: wire(new THREE.BoxGeometry(1.6, 1.6, 1.6), 3.2, 0xffffff), r: 72, tilt: 1.2, sp: 0.014, ph: 4 },
            { mesh: wire(new THREE.IcosahedronGeometry(1, 0), 3.6, ACC), r: 90, tilt: 0.2, sp: -0.006, ph: 1 }
        ].forEach(function (s) {
            var pivot = new THREE.Group();
            pivot.rotation.z = s.tilt;
            pivot.rotation.x = s.tilt * 0.5;
            s.mesh.position.x = s.r;
            pivot.add(s.mesh);
            pivot.rotation.y = s.ph;
            root.add(pivot);
            orbiters.push({ pivot: pivot, mesh: s.mesh, sp: s.sp });
        });

        var N = 380;
        var pos = new Float32Array(N * 3);
        for (var i = 0; i < N; i++) {
            var r = 95 + Math.random() * 60;
            var a = Math.random() * Math.PI * 2;
            var b = Math.acos(2 * Math.random() - 1);
            pos[i * 3] = r * Math.sin(b) * Math.cos(a);
            pos[i * 3 + 1] = r * Math.cos(b);
            pos[i * 3 + 2] = r * Math.sin(b) * Math.sin(a);
        }
        var sg = new THREE.BufferGeometry();
        sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        var stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.8, transparent: true, opacity: 0.45 }));
        scene.add(stars);

        var vel = { x: 0, y: 0 };
        var dragging = false;
        var last = { x: 0, y: 0 };

        if (draggable) {
            container.style.cursor = 'grab';
            container.style.touchAction = 'pan-y';
            container.style.pointerEvents = 'auto';
            container.addEventListener('pointerdown', function (e) {
                dragging = true;
                last.x = e.clientX;
                last.y = e.clientY;
                container.classList.add('drag');
                container.style.cursor = 'grabbing';
                if (container.setPointerCapture) container.setPointerCapture(e.pointerId);
            });
            container.addEventListener('pointermove', function (e) {
                if (!dragging) return;
                var dx = e.clientX - last.x;
                var dy = e.clientY - last.y;
                last.x = e.clientX;
                last.y = e.clientY;
                vel.y = dx * 0.006;
                vel.x = dy * 0.006;
                root.rotation.y += vel.y;
                root.rotation.x = Math.max(-1.2, Math.min(1.2, root.rotation.x + vel.x));
            });
            function up() {
                dragging = false;
                container.classList.remove('drag');
                container.style.cursor = 'grab';
            }
            container.addEventListener('pointerup', up);
            container.addEventListener('pointercancel', up);
        }

        function handleResize() {
            var w = container.clientWidth;
            var h = container.clientHeight;
            if (!w || !h) return;
            renderer.setSize(w, h);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        }
        window.addEventListener('resize', handleResize);

        var clk = 0;
        function renderFrame() {
            renderer.render(scene, camera);
        }

        if (reduce) {
            runner.position.copy(curve.getPoint(0.25));
            renderFrame();
            return { resize: handleResize };
        }

        function animate() {
            requestAnimationFrame(animate);
            if (document.hidden || container.offsetParent === null) return;
            clk += 0.016;
            if (!dragging) {
                root.rotation.y += 0.0025 + vel.y;
                root.rotation.x = Math.max(-1.2, Math.min(1.2, root.rotation.x + vel.x));
                vel.x *= 0.95;
                vel.y *= 0.95;
            }
            buses.forEach(function (b) { b.pivot.rotation.y += b.speed; });
            orbiters.forEach(function (o) {
                o.pivot.rotation.y += o.sp;
                o.mesh.rotation.x += 0.02;
                o.mesh.rotation.y += 0.015;
            });
            nodes.forEach(function (n) {
                var s = 1 + 0.35 * Math.sin(clk * 3 + n.off);
                n.halo.scale.set(s, s, s);
                n.halo.material.opacity = 0.75 - 0.35 * Math.abs(Math.sin(clk * 3 + n.off));
            });
            runner.position.copy(curve.getPoint((clk * 0.18) % 1));
            stars.rotation.y -= 0.0004;
            renderFrame();
        }
        animate();

        return { resize: handleResize };
    };
})();
