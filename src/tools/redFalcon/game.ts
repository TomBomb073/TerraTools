import { Chiptune } from "./audio";
import { pushCheat } from "./cheat";
import { overlapsPlatform, PLATFORM_THICK, PLATFORM_TOP, supportTop, TILE } from "./collision";
import { centerText, text } from "./font";
import { BODY, levelById, nextStage, stagePace, type StageId, type WeaponId } from "./levels";
import { ART, blit } from "./sprites";
const GRAV = 0.2;
const JUMP = -4.6;
const RUN = 0.95;
const VIEW_W = 256;
const VIEW_H = 240;
const PLAY_H = 224;

export type FalconMode = "boot" | "controls" | "play" | "pause" | "clear" | "warning" | "over" | "ending";

interface Body {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  onGround: boolean;
}

interface Actor extends Body {
  kind: string;
  hp: number;
  face: number;
  t: number;
  fly: boolean;
  baseY: number;
  scored: boolean;
}

interface Shot extends Body {
  damage: number;
  pierce: boolean;
  bunny: boolean;
  life: number;
  seen: Set<Actor>;
  color: string;
}

interface Boom { x: number; y: number; t: number }
interface Item { weapon: Exclude<WeaponId, "B">; x: number; y: number }

const GUN: Record<WeaponId, { cool: number; damage: number; speed: number; color: string; w: number; h: number }> = {
  B: { cool: 8, damage: 1, speed: 3.4, color: "#f9c6c8", w: 4, h: 2 },
  S: { cool: 14, damage: 1, speed: 3.1, color: "#edb658", w: 4, h: 2 },
  F: { cool: 16, damage: 3, speed: 2.3, color: "#ff7a32", w: 6, h: 4 },
  L: { cool: 6, damage: 1, speed: 5, color: "#ff4fd8", w: 10, h: 2 },
};

const PLAYER_COLORS = {
  H: "#6b3e22",
  S: "#f0c39a",
  E: "#f7f4ee",
  P: "#1c1424",
  T: "#d7d8e0",
  D: "#8e93a3",
  N: "#6d4a32",
  B: "#3c281c",
};

const PALETTE = {
  surface: { sky: "#181931", far: "#44174e", brick: "#662249", edge: "#3a1844", accent: "#edb658", lava: "#ff7a32" },
  cave: { sky: "#100818", far: "#241433", brick: "#3a3050", edge: "#1a1428", accent: "#a89060", lava: "#c45a28" },
  underworld: { sky: "#140208", far: "#3a0a12", brick: "#4a121c", edge: "#1a060a", accent: "#edb658", lava: "#ff6a1a" },
  slime: { sky: "#101828", far: "#1a3050", brick: "#243044", edge: "#101820", accent: "#7eb6ff", lava: "#ff7a32" },
  wall: { sky: "#140208", far: "#3a0a12", brick: "#4a121c", edge: "#1a060a", accent: "#edb658", lava: "#ff6a1a" },
};

export class FalconGame {
  private ctx: CanvasRenderingContext2D | null;
  private audio = new Chiptune();
  private raf = 0;
  private alive = false;
  private mode: FalconMode = "boot";
  private frame = 0;
  private held = new Set<string>();
  private cheat: string[] = [];
  private dev = false;
  private reduced: boolean;
  private menu = 0;
  private jumpBuffer = 0;
  private cool = 0;
  private drop = 0;
  private score = 0;
  private slimes = 0;
  private played = 0;
  private weapon: WeaponId = "B";
  private banner = 0;
  private flash = 0;
  private shake = 0;
  private clearTimer = 0;
  private cam = 0;
  private scroll = 0.42;
  private wallHp = 48;
  private lavaTick = 0;
  private level = levelById("surface");
  private rows: string[] = [];
  private worldW = 256;
  private player: Body & { face: number; crouch: boolean; hp: number; iframe: number; onPlatform: boolean } = {
    x: 28, y: 160, w: 12, h: 16, vx: 0, vy: 0, onGround: false, face: 1, crouch: false, hp: 3, iframe: 0, onPlatform: false,
  };
  private enemies: Actor[] = [];
  private shots: Shot[] = [];
  private foeShots: Shot[] = [];
  private booms: Boom[] = [];
  private items: Item[] = [];
  private muted = false;
  private pace = 0;
  private onKey: (event: KeyboardEvent) => void;
  private onUp: (event: KeyboardEvent) => void;
  private onClick: () => void;

  constructor(
    private canvas: HTMLCanvasElement,
    private hooks: { onMode: (mode: FalconMode) => void; onExit: () => void; onMuted?: (muted: boolean) => void; reduced: boolean },
  ) {
    this.ctx = canvas.getContext("2d");
    this.reduced = hooks.reduced;
    this.onKey = (event) => this.key(event, true);
    this.onUp = (event) => this.key(event, false);
    this.onClick = () => this.click();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.audio.setMuted(muted);
    this.hooks.onMuted?.(muted);
  }

  start() {
    this.alive = true;
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onUp);
    this.canvas.addEventListener("click", this.onClick);
    this.canvas.focus({ preventScroll: true });
    this.draw();
    this.raf = requestAnimationFrame(() => this.loop());
  }

  stop() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onUp);
    this.canvas.removeEventListener("click", this.onClick);
    this.audio.close();
    this.held.clear();
  }

  private loop() {
    if (!this.alive) return;
    this.pace += 0.85;
    if (this.pace >= 1) {
      this.pace -= 1;
      this.frame++;
      this.update();
    }
    this.draw();
    this.raf = requestAnimationFrame(() => this.loop());
  }

  private goto(mode: FalconMode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.hooks.onMode(mode);
  }

  private key(event: KeyboardEvent, down: boolean) {
    const code = event.code;
    if (code === "KeyM") {
      event.preventDefault();
      if (down && !event.repeat) this.setMuted(!this.muted);
      return;
    }
    const swallow = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Escape", "Enter", "KeyJ", "KeyZ", "KeyK"].includes(code);
    if (swallow) event.preventDefault();
    if (!down) {
      this.held.delete(code);
      return;
    }
    if (event.repeat) {
      if (this.mode === "play") this.held.add(code);
      return;
    }
    this.held.add(code);
    this.audio.unlock();
    if (this.mode === "boot") {
      if (code === "Escape") this.hooks.onExit();
      else if (pushCheat(this.cheat, code)) {
        this.dev = true;
        this.audio.pickup();
      } else if (code === "Enter" || code === "Space") this.goto("controls");
      return;
    }
    if (this.mode === "controls") {
      if (code === "Escape") this.hooks.onExit();
      else this.begin();
      return;
    }
    if (this.mode === "pause") {
      if (code === "ArrowUp" || code === "ArrowDown") this.menu = this.menu === 0 ? 1 : 0;
      else if (code === "Escape" || (code === "Enter" && this.menu === 0)) this.goto("play");
      else if (code === "Enter" && this.menu === 1) this.hooks.onExit();
      return;
    }
    if (this.mode === "over") {
      if (code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight") this.menu = this.menu === 0 ? 1 : 0;
      else if (code === "Enter" || code === "Space") {
        if (this.menu === 0) this.retry();
        else this.hooks.onExit();
      }
      return;
    }
    if (this.mode === "ending") {
      if (code === "Enter" || code === "Space" || code === "Escape") this.hooks.onExit();
      return;
    }
    if (this.mode === "clear") {
      this.startWarning();
      return;
    }
    if (this.mode === "warning") {
      this.load("wall");
      return;
    }
    if (code === "Escape") {
      this.menu = 0;
      this.goto("pause");
      return;
    }
    if (code === "Space" || code === "KeyK") this.jumpBuffer = 6;
  }

  private click() {
    this.audio.unlock();
    this.canvas.focus({ preventScroll: true });
    if (this.mode === "boot") this.goto("controls");
    else if (this.mode === "controls") this.begin();
    else if (this.mode === "clear") this.startWarning();
    else if (this.mode === "warning") this.load("wall");
    else if (this.mode === "pause") this.goto("play");
    else if (this.mode === "over") {
      if (this.menu === 0) this.retry();
      else this.hooks.onExit();
    } else if (this.mode === "ending") this.hooks.onExit();
  }

  private begin() {
    this.score = 0;
    this.slimes = 0;
    this.played = 0;
    this.player.hp = 3;
    this.weapon = "B";
    this.load("surface");
  }

  private retry() {
    this.player.hp = 3;
    this.load(this.level.id);
  }

  private startWarning() {
    this.clearTimer = 190;
    this.audio.play("boss");
    this.goto("warning");
  }

  private load(id: StageId) {
    this.level = levelById(id);
    this.rows = this.level.rows.map((row) => row);
    this.worldW = this.rows[0].length * TILE;
    this.cam = 0;
    this.scroll = 0.42;
    this.wallHp = 48;
    this.banner = 100;
    this.flash = this.reduced ? 0 : 8;
    this.shots = [];
    this.foeShots = [];
    this.booms = [];
    this.player.x = this.level.chase ? 96 : 28;
    this.player.y = 11 * TILE - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.face = 1;
    this.player.iframe = 40;
    this.player.onGround = false;
    this.enemies = this.level.spawns.map((spawn) => {
      const spec = BODY[spawn.kind];
      return {
        kind: spawn.kind,
        x: spawn.col * TILE,
        y: spawn.row * TILE,
        w: spec.h === 32 ? 32 : 14,
        h: spec.h,
        vx: 0,
        vy: 0,
        hp: spec.hp,
        face: -1,
        t: 0,
        fly: Boolean(spec.fly),
        baseY: spawn.row * TILE,
        onGround: false,
        scored: false,
      };
    });
    this.items = this.level.pickups.map((pickup) => ({
      weapon: pickup.weapon,
      x: pickup.col * TILE,
      y: pickup.row * TILE - 12,
    }));
    this.audio.play(this.level.music);
    this.goto("play");
  }

  private update() {
    if (this.mode === "play") {
      this.played++;
      this.audio.tick();
      this.play();
    } else if (this.mode === "pause") {
      this.audio.tick();
    } else if (this.mode === "clear" || this.mode === "warning") {
      this.audio.tick();
      this.clearTimer--;
      if (this.clearTimer <= 0) {
        if (this.mode === "clear") this.startWarning();
        else this.load("wall");
      }
    }
    if (this.cool > 0) this.cool--;
  }

  private play() {
    if (this.level.chase) {
      this.cam = Math.min(this.cam + this.scroll, Math.max(0, this.worldW - VIEW_W));
      this.scroll = Math.min(0.72, this.scroll + 0.0008);
      if (this.frame % 100 === 0 && this.wallHp > 0) this.spawnHungry();
    }
    this.updatePlayer();
    this.updateEnemies();
    this.updateShots();
    this.collect();
    this.cleanup();
    if (!this.level.chase) {
      this.cam = clamp(this.player.x + this.player.w / 2 - VIEW_W / 2, 0, Math.max(0, this.worldW - VIEW_W));
    }
    if (this.banner > 0) this.banner--;
    if (this.player.iframe > 0) this.player.iframe--;
    if (this.player.y > PLAY_H) this.hurt(true);
  }

  private updatePlayer() {
    const left = this.held.has("ArrowLeft");
    const right = this.held.has("ArrowRight");
    this.player.vx = (right ? RUN : 0) - (left ? RUN : 0);
    if (right && !left) this.player.face = 1;
    if (left && !right) this.player.face = -1;
    this.player.crouch = this.held.has("ArrowDown");
    if (this.player.crouch && this.player.onPlatform) this.drop = 8;
    if (this.drop > 0) this.drop--;
    if (this.jumpBuffer > 0 && this.player.onGround && this.drop === 0) {
      this.player.vy = JUMP;
      this.player.onGround = false;
      this.jumpBuffer = 0;
      this.audio.jump();
    } else if (this.jumpBuffer > 0) this.jumpBuffer--;
    this.player.vy = Math.min(4.4, this.player.vy + GRAV);
    this.resolveX(this.player);
    this.resolveY(this.player, true);
    if (this.level.chase) {
      const min = this.cam + 10;
      if (this.player.x < min) {
        this.player.x = min;
        if (this.frame % 12 === 0) this.hurt(false);
      }
      this.player.x = Math.min(this.player.x, this.cam + VIEW_W - this.player.w - 4);
    }
    if ((this.held.has("KeyJ") || this.held.has("KeyZ")) && this.cool <= 0) this.fire();
    if (this.touching("~")) {
      this.lavaTick++;
      if (this.lavaTick % 20 === 1) this.hurt(false);
    } else this.lavaTick = 0;
    if (!this.level.chase && this.onDoor()) {
      const next = nextStage(this.level.id);
      if (next && next !== "wall") this.load(next);
    }
  }

  private fire() {
    const gun = GUN[this.weapon];
    const cap = this.dev ? 12 : 6;
    if (this.shots.length >= cap) return;
    const up = this.held.has("ArrowUp");
    const down = this.held.has("ArrowDown");
    const vertical = (up && !down) || (down && !up);
    const dir = this.level.chase ? -1 : this.player.face;
    const spread = this.weapon === "S" ? [-0.55, 0, 0.55] : [0];
    for (const fan of spread) {
      if (this.shots.length >= cap) break;
      const vx = vertical ? fan : dir * gun.speed;
      const vy = vertical ? (up ? -gun.speed : gun.speed) : fan;
      const wide = vertical ? gun.h : gun.w;
      const tall = vertical ? gun.w : gun.h;
      this.shots.push({
        x: vertical
          ? this.player.x + this.player.w / 2 - wide / 2 + fan * 3
          : this.player.x + (dir > 0 ? this.player.w : -wide),
        y: up && !down
          ? this.player.y - tall - 1
          : down && !up
            ? this.player.y + this.player.h + 1
            : this.player.y + (this.player.crouch ? 10 : 6),
        w: this.dev && !vertical ? 8 : wide,
        h: this.dev && !vertical ? 6 : tall,
        vx,
        vy,
        damage: this.dev ? gun.damage + 1 : gun.damage,
        pierce: this.weapon === "L",
        bunny: this.dev,
        life: 80,
        seen: new Set(),
        color: gun.color,
        onGround: false,
      });
    }
    this.cool = gun.cool;
    this.audio.shoot();
  }

  private updateEnemies() {
    const pace = stagePace(this.level.id);
    for (const enemy of this.enemies) {
      enemy.t++;
      if (enemy.fly) {
        if (enemy.kind === "hungry") {
          enemy.x += 1.55 * pace;
          enemy.y = enemy.baseY + Math.sin(enemy.t / 8) * 20;
          if (enemy.x > this.cam + VIEW_W + 8) {
            enemy.hp = 0;
            enemy.scored = true;
          }
        } else {
          enemy.x += enemy.face * (enemy.kind === "demon" ? 0.55 : 0.75) * pace;
          enemy.y = enemy.baseY + Math.sin(enemy.t / 14) * 12;
          if (enemy.x < 8 || enemy.x > this.worldW - 24) enemy.face *= -1;
          if ((enemy.kind === "demon" || enemy.kind === "eye") && enemy.t % 100 === 0) this.enemyShot(enemy);
        }
      } else if (enemy.kind === "slime" || enemy.kind === "lavaslime" || enemy.kind === "imp" || enemy.kind === "giant") {
        if (enemy.onGround && enemy.t > 28) {
          enemy.face = this.player.x > enemy.x ? 1 : -1;
          enemy.vy = (enemy.kind === "giant" ? -4.1 : -3.3) * Math.min(1, 0.85 + pace * 0.15);
          enemy.vx = enemy.face * (enemy.kind === "giant" ? 0.75 : enemy.kind === "lavaslime" ? 0.7 : 0.5) * pace;
          enemy.onGround = false;
          enemy.t = 0;
          if (enemy.kind === "giant") this.shake = 6;
          if (enemy.kind === "imp") this.enemyShot(enemy);
        }
        enemy.vy = Math.min(4.4, enemy.vy + GRAV);
        this.resolveX(enemy);
        this.resolveY(enemy, false);
      } else {
        enemy.face = this.player.x > enemy.x ? 1 : -1;
        enemy.vx = enemy.face * 0.42 * pace;
        const ahead = enemy.x + (enemy.face > 0 ? enemy.w + 2 : -2);
        if (enemy.onGround && !this.solidAt(ahead, enemy.y + enemy.h + 2)) enemy.vx = 0;
        enemy.vy = Math.min(4.4, enemy.vy + GRAV);
        this.resolveX(enemy);
        this.resolveY(enemy, false);
        if (enemy.kind === "skeleton" && enemy.t % 110 === 0) this.enemyShot(enemy);
      }
      if (enemy.hp > 0 && overlap(enemy, this.player)) this.hurt(false);
    }
  }

  private enemyShot(enemy: Actor) {
    if (this.foeShots.length >= 4) return;
    const dir = this.player.x > enemy.x ? 1 : -1;
    this.foeShots.push({
      x: enemy.x + 4,
      y: enemy.y + 6,
      w: 4,
      h: 3,
      vx: dir * 1.5 * stagePace(this.level.id),
      vy: 0,
      damage: 1,
      pierce: false,
      bunny: false,
      life: 90,
      seen: new Set(),
      color: "#ffb15a",
      onGround: false,
    });
  }

  private spawnHungry() {
    this.enemies.push({
      kind: "hungry",
      x: this.cam + 18,
      y: 48 + (this.frame % 5) * 22,
      w: 14,
      h: 16,
      vx: 0,
      vy: 0,
      hp: BODY.hungry.hp,
      face: 1,
      t: 0,
      fly: true,
      baseY: 64 + (this.frame % 4) * 24,
      onGround: false,
      scored: false,
    });
  }

  private updateShots() {
    const keep: Shot[] = [];
    for (const shot of this.shots) {
      shot.x += shot.vx;
      shot.y += shot.vy;
      shot.life--;
      if (shot.life <= 0) continue;
      if (this.blocked(shot)) continue;
      let dead = false;
      if (this.level.chase && shot.x < this.cam + 30) {
        this.wallHp -= shot.damage;
        this.shake = 4;
        this.audio.boss();
        dead = true;
      }
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0 || !overlap(shot, enemy)) continue;
        if (shot.pierce && shot.seen.has(enemy)) continue;
        enemy.hp -= shot.damage;
        shot.seen.add(enemy);
        this.audio.hit();
        if (!shot.pierce) dead = true;
      }
      if (!dead) keep.push(shot);
    }
    this.shots = keep;
    this.foeShots = this.foeShots.filter((shot) => {
      shot.x += shot.vx;
      shot.life--;
      if (shot.life <= 0 || this.blocked(shot)) return false;
      if (overlap(shot, this.player)) {
        this.hurt(false);
        return false;
      }
      return true;
    });
  }

  private collect() {
    this.items = this.items.filter((item) => {
      if (!overlap({ ...item, w: 12, h: 12 }, this.player)) return true;
      this.weapon = item.weapon;
      this.score += 50;
      this.audio.pickup();
      return false;
    });
  }

  private cleanup() {
    let cleared = false;
    for (const enemy of this.enemies) {
      if (enemy.hp > 0 || enemy.scored) continue;
      enemy.scored = true;
      this.score += BODY[enemy.kind]?.score ?? 100;
      if (enemy.kind === "slime" || enemy.kind === "lavaslime" || enemy.kind === "giant") this.slimes++;
      this.booms.push({ x: enemy.x, y: enemy.y, t: 0 });
      this.audio.hit();
      if (enemy.kind === "giant") cleared = true;
    }
    this.enemies = this.enemies.filter((enemy) => enemy.hp > 0);
    this.booms.forEach((boom) => boom.t++);
    this.booms = this.booms.filter((boom) => boom.t < 16);
    if (cleared) {
      this.clearTimer = 110;
      this.audio.play("none");
      this.audio.win();
      this.goto("clear");
    }
    if (this.level.chase && this.wallHp <= 0) {
      this.score += 5000;
      this.audio.play("none");
      this.audio.win();
      this.goto("ending");
    }
  }

  private hurt(lethal: boolean) {
    if (this.mode !== "play" || this.dev) return;
    if (!lethal && this.player.iframe > 0) return;
    this.player.hp -= lethal ? this.player.hp : 1;
    this.player.iframe = 50;
    this.shake = 8;
    if (this.player.hp <= 0) {
      this.audio.down();
      this.audio.play("none");
      this.menu = 0;
      this.goto("over");
    } else this.audio.hurt();
  }

  private resolveX(body: Body) {
    body.x += body.vx;
    const x0 = Math.floor(body.x / TILE);
    const x1 = Math.floor((body.x + body.w - 0.01) / TILE);
    const y0 = Math.floor(body.y / TILE);
    const y1 = Math.floor((body.y + body.h - 0.01) / TILE);
    for (let row = y0; row <= y1; row++) {
      for (let col = x0; col <= x1; col++) {
        if (!this.hard(col, row)) continue;
        if (body.vx > 0) body.x = col * TILE - body.w;
        else if (body.vx < 0) body.x = (col + 1) * TILE;
        body.vx = 0;
      }
    }
    body.x = clamp(body.x, 0, this.worldW - body.w);
  }

  private resolveY(body: Body, player: boolean) {
    const before = body.y + body.h;
    body.y += body.vy;
    body.onGround = false;
    if (player) this.player.onPlatform = false;
    const x0 = Math.floor(body.x / TILE);
    const x1 = Math.floor((body.x + body.w - 0.01) / TILE);
    const y0 = Math.floor(body.y / TILE);
    const y1 = Math.floor((body.y + body.h - 0.01) / TILE);
    for (let row = y0; row <= y1; row++) {
      for (let col = x0; col <= x1; col++) {
        const tile = this.tile(col, row);
        const surface = supportTop(tile, row);
        if (surface == null) continue;
        const platform = tile === "-";
        if (platform && (body.vy < 0 || before > surface + 1 || (player && this.drop > 0))) continue;
        if (body.vy > 0) {
          body.y = surface - body.h;
          body.vy = 0;
          body.onGround = true;
          if (player && platform) this.player.onPlatform = true;
        } else if (body.vy < 0 && !platform) {
          body.y = (row + 1) * TILE;
          body.vy = 0;
        }
      }
    }
  }

  private tile(col: number, row: number): string {
    return this.rows[row]?.[col] ?? "#";
  }

  private hard(col: number, row: number): boolean {
    const tile = this.tile(col, row);
    return tile === "#" || tile === "~";
  }

  private solidAt(x: number, y: number): boolean {
    return this.hard(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  private blocked(shot: Shot): boolean {
    const col = Math.floor((shot.x + shot.w / 2) / TILE);
    const row = Math.floor((shot.y + shot.h / 2) / TILE);
    return overlapsPlatform(this.tile(col, row), shot.y + shot.h / 2);
  }

  private touching(kind: string): boolean {
    const x0 = Math.floor(this.player.x / TILE);
    const x1 = Math.floor((this.player.x + this.player.w - 0.01) / TILE);
    const y0 = Math.floor(this.player.y / TILE);
    const y1 = Math.floor((this.player.y + this.player.h - 0.01) / TILE);
    for (let row = y0; row <= y1; row++) {
      for (let col = x0; col <= x1; col++) if (this.tile(col, row) === kind) return true;
    }
    return false;
  }

  private onDoor(): boolean {
    const x0 = Math.floor(this.player.x / TILE);
    const x1 = Math.floor((this.player.x + this.player.w - 0.01) / TILE);
    const y0 = Math.floor(this.player.y / TILE);
    const y1 = Math.floor((this.player.y + this.player.h - 0.01) / TILE);
    for (let row = y0; row <= y1; row++) {
      for (let col = x0; col <= x1; col++) if (this.tile(col, row) === "D") return true;
    }
    return false;
  }

  private draw() {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    if (this.mode === "boot") this.drawBoot(ctx);
    else if (this.mode === "controls") this.drawControls(ctx);
    else if (this.mode === "warning") this.drawWarning(ctx);
    else if (this.mode === "over") this.drawOver(ctx);
    else if (this.mode === "ending") this.drawEnding(ctx);
    else {
      ctx.save();
      if (this.shake > 0 && !this.reduced) {
        ctx.translate(this.frame % 2 === 0 ? 2 : -2, 0);
        this.shake--;
      }
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_W, PLAY_H);
      ctx.clip();
      this.drawWorld(ctx);
      ctx.restore();
      this.drawHud(ctx);
      if (this.mode === "pause") this.drawPause(ctx);
      if (this.mode === "clear") this.overlay(ctx, ["AREA CLEAR"]);
    }
    if (this.flash > 0) {
      this.noise(ctx);
      this.flash--;
    }
  }

  private drawWorld(ctx: CanvasRenderingContext2D) {
    const pal = PALETTE[this.level.id];
    ctx.fillStyle = pal.sky;
    ctx.fillRect(0, 0, VIEW_W, PLAY_H);
    ctx.fillStyle = pal.far;
    for (let i = 0; i < 10; i++) {
      const x = Math.round(((i * 64 - this.cam * 0.35) % 320 + 320) % 320) - 20;
      ctx.fillRect(x, 150, 36, 26);
    }
    const c0 = Math.max(0, Math.floor(this.cam / TILE) - 1);
    const c1 = Math.min(this.rows[0].length, Math.ceil((this.cam + VIEW_W) / TILE) + 1);
    for (let row = 0; row < this.rows.length; row++) {
      for (let col = c0; col < c1; col++) {
        const tile = this.rows[row][col];
        if (tile === "." || tile === "D") {
          if (tile === "D") {
            ctx.fillStyle = pal.accent;
            ctx.fillRect(col * TILE - this.cam + 6, row * TILE, 4, TILE);
          }
          continue;
        }
        const x = col * TILE - this.cam;
        const y = row * TILE;
        if (tile === "-") {
          ctx.fillStyle = pal.accent;
          ctx.fillRect(x, y + PLATFORM_TOP, TILE, PLATFORM_THICK);
          continue;
        }
        ctx.fillStyle = tile === "~" ? pal.lava : pal.brick;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = tile === "~" ? "#edb658" : pal.edge;
        ctx.fillRect(x, y, TILE, 1);
        ctx.fillRect(x, y, 1, TILE);
        if (tile === "~" && (col + this.frame / 8) % 3 < 1) {
          ctx.fillStyle = "#fff2c8";
          ctx.fillRect(x + 4, y + 6, 3, 2);
        } else if ((col * 3 + row) % 5 === 0) {
          ctx.fillStyle = pal.accent;
          ctx.fillRect(x + 5, y + 6, 2, 2);
        }
      }
    }
    for (const item of this.items) this.drawPickup(ctx, item);
    this.enemies.forEach((enemy, index) => {
      if (this.enemies.length > 4 && index >= 4 && this.frame % 2 === 0) return;
      this.drawEnemy(ctx, enemy);
    });
    this.drawPlayer(ctx);
    for (const shot of this.shots) this.drawShot(ctx, shot, true);
    for (const shot of this.foeShots) this.drawShot(ctx, shot, false);
    for (const boom of this.booms) {
      const frame = ART.boom[Math.min(2, Math.floor(boom.t / 5))];
      blit(ctx, frame, boom.x - this.cam, boom.y, { "1": "#edb658", "2": "#f9c6c8" }, false, 2);
    }
    if (this.level.chase) this.drawWall(ctx);
    if (this.banner > 20) centerText(ctx, this.level.title, 40, "#f9c6c8", 2);
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    if (this.player.iframe > 0 && Math.floor(this.frame / 3) % 2 === 0) return;
    const up = this.held.has("ArrowUp");
    const down = this.held.has("ArrowDown");
    const running = !up && !down && Math.abs(this.player.vx) > 0.2 && this.player.onGround;
    const frame = up ? 3 : down ? 4 : running ? 1 + (Math.floor(this.frame / 8) % 2) : 0;
    blit(ctx, ART.player[frame], this.player.x - 2 - this.cam, this.player.y, PLAYER_COLORS, this.player.face < 0, 1);
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, enemy: Actor) {
    const frame = ART[enemy.kind === "lavaslime" || enemy.kind === "giant" ? "slime" : enemy.kind as keyof typeof ART];
    const sheet = Array.isArray(frame[0]) ? frame as string[][] : ART.slime;
    const index = Math.floor(enemy.t / 10) % sheet.length;
    const scale = enemy.kind === "giant" ? 4 : 2;
    const colors = enemyColors(enemy.kind);
    blit(ctx, sheet[index], enemy.x - this.cam, enemy.y, colors, enemy.face < 0, scale);
  }

  private drawShot(ctx: CanvasRenderingContext2D, shot: Shot, friendly: boolean) {
    const x = shot.x - this.cam;
    if (shot.bunny) {
      blit(ctx, ART.bunny[0], x, shot.y, { "1": "#f9c6c8", "2": rainbow(this.frame) }, false, 1);
      return;
    }
    ctx.fillStyle = friendly ? (this.dev ? rainbow(this.frame) : shot.color) : shot.color;
    ctx.fillRect(Math.round(x), Math.round(shot.y), shot.w, shot.h);
  }

  private drawPickup(ctx: CanvasRenderingContext2D, item: Item) {
    const y = item.y + (Math.floor(this.frame / 12) % 2);
    ctx.fillStyle = "#181931";
    ctx.fillRect(item.x - this.cam, y, 12, 12);
    ctx.fillStyle = "#edb658";
    ctx.fillRect(item.x - this.cam + 1, y + 1, 10, 10);
    text(ctx, item.weapon, item.x - this.cam + 2, y + 3, "#181931", 1);
  }

  private drawWall(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "#7a2038";
    ctx.fillRect(0, 0, 28, PLAY_H);
    ctx.fillStyle = "#ffb0b8";
    ctx.fillRect(6, 36, 16, 8);
    for (let y = 70; y < 200; y += 18) ctx.fillRect(4, y, 18, 6);
    const blink = Math.floor(this.frame / 30) % 6 === 0;
    ctx.fillStyle = blink ? "#3a1020" : "#f9c6c8";
    ctx.fillRect(8, 90, 12, blink ? 2 : 10);
    if (!blink) {
      ctx.fillStyle = "#181931";
      ctx.fillRect(12, 94, 4, 4);
    }
    if (this.dev) {
      ctx.fillStyle = "#181931";
      ctx.fillRect(6, 88, 16, 4);
      ctx.fillStyle = "#edb658";
      ctx.fillRect(7, 89, 6, 2);
      ctx.fillRect(15, 89, 6, 2);
    }
    const chunks = Math.ceil((this.wallHp / 48) * 8);
    ctx.fillStyle = "#edb658";
    for (let i = 0; i < chunks; i++) ctx.fillRect(4 + (i % 4) * 6, 12 + Math.floor(i / 4) * 6, 5, 4);
  }

  private drawHud(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "#100814";
    ctx.fillRect(0, PLAY_H, VIEW_W, 16);
    const cream = "#f9c6c8";
    text(ctx, `1UP ${String(this.player.hp).padStart(2, "0")}`, 4, 228, cream, 1);
    text(ctx, String(this.score).padStart(6, "0"), 58, 228, cream, 1);
    text(ctx, `GUN ${this.weapon}`, 168, 228, "#edb658", 1);
    for (let i = 0; i < this.player.hp; i++) {
      ctx.fillStyle = "#a34054";
      ctx.fillRect(128 + i * 8, 230, 5, 5);
    }
  }

  private drawBoot(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = this.frame % 180 === 0 ? "#2a0830" : "#100814";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const title = this.frame % 97 === 0 ? "#ff4fd8" : "#edb658";
    centerText(ctx, "RED FALCON", 28, title, 2);
    centerText(ctx, "CRIMSON COMMANDOS", 52, "#f9c6c8", 1);
    centerText(ctx, "(C) 1988 TERRATOOLS SOFTWARE", 84, "#c9a0a8", 1);
    centerText(ctx, "BUILD 0.83", 98, "#c9a0a8", 1);
    centerText(ctx, "THE CRIMSON SIGNAL HAS AWAKENED", 124, "#edb658", 1);
    if (this.dev) centerText(ctx, "DEV MODE", 142, "#ff4fd8", 1);
    centerText(ctx, "PRESS ENTER", 176, Math.floor(this.frame / 20) % 2 === 0 ? "#f9c6c8" : "#edb658", 2);
  }

  private drawControls(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "#100814";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    centerText(ctx, "CONTROLS", 18, "#edb658", 2);
    this.cap(ctx, "LEFT", 28, 48);
    this.cap(ctx, "RIGHT", 78, 48);
    text(ctx, "MOVE", 140, 52, "#f9c6c8", 2);
    this.cap(ctx, "SPC", 28, 78);
    this.cap(ctx, "K", 78, 78);
    text(ctx, "JUMP", 140, 82, "#f9c6c8", 2);
    this.cap(ctx, "UP", 28, 108);
    this.cap(ctx, "DOWN", 78, 108);
    text(ctx, "AIM", 140, 112, "#f9c6c8", 2);
    this.cap(ctx, "J", 28, 138);
    this.cap(ctx, "Z", 78, 138);
    text(ctx, "SHOOT", 140, 142, "#f9c6c8", 2);
    this.cap(ctx, "ESC", 28, 168);
    text(ctx, "EXIT", 140, 172, "#f9c6c8", 2);
    centerText(ctx, "DOWN DROPS THROUGH", 198, "#c9a0a8", 1);
    centerText(ctx, "PRESS ANY KEY", 214, Math.floor(this.frame / 20) % 2 === 0 ? "#edb658" : "#f9c6c8", 1);
    blit(ctx, ART.player[this.frame % 3], 210, 70, PLAYER_COLORS, false, 1);
  }

  private cap(ctx: CanvasRenderingContext2D, label: string, x: number, y: number) {
    const width = Math.max(28, label.length * 6 + 8);
    ctx.fillStyle = "#f9c6c8";
    ctx.fillRect(x, y, width, 16);
    text(ctx, label, x + 4, y + 4, "#181931", 1);
  }

  private drawWarning(ctx: CanvasRenderingContext2D) {
    const hot = Math.floor(this.frame / 8) % 2 === 0;
    ctx.fillStyle = hot ? "#3a0810" : "#100208";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const color = hot ? "#edb658" : "#ff4fd8";
    centerText(ctx, "WARNING", 48, color, 3);
    centerText(ctx, "WARNING", 78, color, 3);
    centerText(ctx, "WARNING", 108, color, 3);
    if (this.clearTimer < 120) centerText(ctx, "THE WALL HAS AWOKEN!!", 160, "#f9c6c8", 1);
  }

  private drawPause(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "rgba(8,0,12,0.55)";
    ctx.fillRect(40, 70, 176, 80);
    centerText(ctx, "PAUSED", 82, "#edb658", 2);
    centerText(ctx, this.menu === 0 ? "> RESUME" : "RESUME", 108, "#f9c6c8", 1);
    centerText(ctx, this.menu === 1 ? "> EXIT" : "EXIT", 122, "#f9c6c8", 1);
  }

  private drawOver(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "#100208";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    centerText(ctx, "GAME OVER", 70, "#edb658", 3);
    centerText(ctx, "CONTINUE?", 112, "#f9c6c8", 2);
    centerText(ctx, this.menu === 0 ? "> YES" : "YES", 146, "#f9c6c8", 2);
    centerText(ctx, this.menu === 1 ? "> NO" : "NO", 170, "#f9c6c8", 2);
  }

  private drawEnding(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = "#100814";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    centerText(ctx, "RED FALCON", 28, "#edb658", 2);
    centerText(ctx, "HAS BEEN DESTROYED", 50, "#f9c6c8", 1);
    centerText(ctx, "YOU HAVE SAVED", 74, "#f9c6c8", 1);
    centerText(ctx, "TERRARIA", 88, "#edb658", 2);
    centerText(ctx, `FINAL SCORE ${String(this.score).padStart(7, "0")}`, 122, "#f9c6c8", 1);
    centerText(ctx, `TIME ${clock(this.played)}`, 138, "#f9c6c8", 1);
    centerText(ctx, `SLIMES DESTROYED ${String(this.slimes).padStart(2, "0")}`, 154, "#f9c6c8", 1);
    centerText(ctx, "CONGRATULATION", 180, "#edb658", 1);
    centerText(ctx, "PRESS ENTER", 206, Math.floor(this.frame / 20) % 2 === 0 ? "#f9c6c8" : "#edb658", 1);
  }

  private overlay(ctx: CanvasRenderingContext2D, lines: string[]) {
    lines.forEach((line, index) => centerText(ctx, line, 96 + index * 16, "#edb658", 2));
  }

  private noise(ctx: CanvasRenderingContext2D) {
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#ff4fd8" : "#edb658";
      ctx.fillRect((this.frame * 17 + i * 31) % 256, (i * 13) % 240, 12, 1);
    }
  }
}

function enemyColors(kind: string): Record<string, string> {
  if (kind === "slime") return { "1": "#16324a", "2": "#3a7eb8", "3": "#d7f4ff" };
  if (kind === "giant") return { "1": "#102038", "2": "#2f6fbe", "3": "#f9c6c8" };
  if (kind === "lavaslime") return { "1": "#4a1408", "2": "#e25820", "3": "#edb658" };
  if (kind === "zombie") return { "1": "#241018", "2": "#6a8a62", "3": "#c9a0a8" };
  if (kind === "eye") return { "1": "#44174e", "2": "#f9c6c8", "3": "#a34054" };
  if (kind === "bat") return { "1": "#241433", "2": "#edb658" };
  if (kind === "skeleton") return { "1": "#3a1844", "2": "#f4e6d2" };
  if (kind === "demon") return { "1": "#2a0610", "2": "#a34054", "3": "#edb658" };
  if (kind === "hungry") return { "1": "#4a1020", "2": "#ff8a7a" };
  return { "1": "#3a1408", "2": "#ffb15a", "3": "#edb658" };
}

function rainbow(frame: number): string {
  return ["#ff4fd8", "#edb658", "#f9c6c8", "#7eb6ff"][frame % 4];
}

function overlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clock(frames: number): string {
  const total = Math.floor(frames / 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
