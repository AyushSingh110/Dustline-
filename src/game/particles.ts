export interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  size: number;
  endSize: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'circle' | 'spark' | 'ring';
}

export interface PooledDecal {
  active: boolean;
  kind: 'shell' | 'scorch' | 'footprint';
  x: number;
  y: number;
  angle: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
}

/**
 * Zero-GC fixed-capacity ring buffers for particles and floor decals.
 */
export class ParticleSystem {
  public readonly particles: PooledParticle[];
  public readonly decals: PooledDecal[];
  private pCursor = 0;
  private dCursor = 0;

  constructor(particleCapacity = 512, decalCapacity = 140) {
    this.particles = Array.from({ length: particleCapacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      drag: 0,
      size: 2,
      endSize: 0,
      life: 0,
      maxLife: 1,
      color: '#F59E0B',
      shape: 'circle',
    }));

    this.decals = Array.from({ length: decalCapacity }, () => ({
      active: false,
      kind: 'shell',
      x: 0,
      y: 0,
      angle: 0,
      size: 4,
      alpha: 0.7,
      life: 0,
      maxLife: 10,
    }));
  }

  public clear(): void {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    for (let i = 0; i < this.decals.length; i++) {
      this.decals[i].active = false;
    }
  }

  public spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    endSize: number,
    maxLife: number,
    color: string,
    shape: 'circle' | 'spark' | 'ring' = 'circle',
    drag: number = 4.5,
  ): void {
    const p = this.particles[this.pCursor];
    this.pCursor = (this.pCursor + 1) % this.particles.length;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.drag = drag;
    p.size = size;
    p.endSize = endSize;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.shape = shape;
  }

  public spawnDecal(
    kind: 'shell' | 'scorch' | 'footprint',
    x: number,
    y: number,
    angle: number,
    size: number,
    maxLife: number,
  ): void {
    const d = this.decals[this.dCursor];
    this.dCursor = (this.dCursor + 1) % this.decals.length;
    d.active = true;
    d.kind = kind;
    d.x = x;
    d.y = y;
    d.angle = angle;
    d.size = size;
    d.alpha = kind === 'scorch' ? 0.45 : kind === 'shell' ? 0.85 : 0.25;
    d.life = maxLife;
    d.maxLife = maxLife;
  }

  public emitBurst(
    x: number,
    y: number,
    count: number,
    speedMin: number,
    speedMax: number,
    color: string,
    sizeMin: number,
    sizeMax: number,
    lifeMin: number,
    lifeMax: number,
    shape: 'circle' | 'spark' = 'circle',
    baseAngle?: number,
    arcSpread: number = Math.PI * 2,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle =
        baseAngle !== undefined
          ? baseAngle + (Math.random() - 0.5) * arcSpread
          : Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      const size = sizeMin + Math.random() * (sizeMax - sizeMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.spawnParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        size,
        0.5,
        life,
        color,
        shape,
        shape === 'spark' ? 5.5 : 3.2,
      );
    }
  }

  public emitShockwave(x: number, y: number, maxRadius: number, color: string, life = 0.28): void {
    this.spawnParticle(x, y, 0, 0, 10, maxRadius, life, color, 'ring', 0);
  }

  public update(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.shape !== 'ring') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const damp = Math.max(0, 1 - p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
      }
    }

    for (let i = 0; i < this.decals.length; i++) {
      const d = this.decals[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
      }
    }
  }
}
