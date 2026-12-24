import * as THREE from 'three';

/**
 * Manages crash sparks, smoke puffs, and subtle brake/tire dust particles.
 */
export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.42);
    this.smokeGeo = new THREE.SphereGeometry(0.28, 7, 7);
  }

  spawnCrashBurst(pos) {
    // Bright orange/gold sparks
    for (let i = 0; i < 28; i++) {
      const color = i % 2 === 0 ? 0xfbbf24 : 0xf97316;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(pos.x + (Math.random() - 0.5) * 1.2, pos.y + 0.7, pos.z);
      const speed = 6 + Math.random() * 14;
      const angle = Math.random() * Math.PI * 2;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed * 0.8,
        vy: 3 + Math.random() * 9,
        vz: Math.sin(angle) * speed * 0.7,
        life: 0.65 + Math.random() * 0.45,
        age: 0,
        gravity: 22,
        grow: 0
      });
    }

    // Dark smoke puffs
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0x334155 : 0x64748b,
        transparent: true,
        opacity: 0.72
      });
      const mesh = new THREE.Mesh(this.smokeGeo, mat);
      mesh.position.set(pos.x + (Math.random() - 0.5) * 1.4, pos.y + 0.5, pos.z + (Math.random() - 0.5));
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 4,
        vy: 2 + Math.random() * 4.5,
        vz: (Math.random() - 0.5) * 4,
        life: 0.9 + Math.random() * 0.7,
        age: 0,
        gravity: -1.5,
        grow: 2.2
      });
    }
  }

  spawnTireSmoke(pos) {
    if (this.particles.length > 90) return;
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.32
    });
    const mesh = new THREE.Mesh(this.smokeGeo, mat);
    mesh.position.set(pos.x + (Math.random() - 0.5) * 0.25, 0.2, pos.z + 1.4);
    mesh.scale.setScalar(0.65);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.9,
      vy: 0.8 + Math.random() * 0.6,
      vz: 14,
      life: 0.42,
      age: 0,
      gravity: 0,
      grow: 1.8
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.1, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const t = p.age / p.life;
      p.mesh.material.opacity = (1 - t) * (p.grow > 0 ? 0.55 : 1);
      if (p.grow > 0) {
        p.mesh.scale.setScalar(0.65 + t * p.grow);
      } else {
        p.mesh.rotation.x += dt * 8;
        p.mesh.rotation.y += dt * 6;
      }
    }
  }

  clear() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this.particles = [];
  }
}
