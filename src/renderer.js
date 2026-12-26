import { WORLD_W, WORLD_H } from './levels.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(game) {
    const ctx = this.ctx;
    const lvl = game.level;
    const pal = lvl.palette;
    const st = game.state;

    ctx.save();

    // Subtle screen shake on impact/death
    if (game.shake > 0.2) {
      const sx = (Math.random() - 0.5) * game.shake;
      const sy = (Math.random() - 0.5) * game.shake;
      ctx.translate(sx, sy);
    }

    // 1. Warm gradient background
    const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    bg.addColorStop(0, pal.bgTop);
    bg.addColorStop(1, pal.bgBottom);
    ctx.fillStyle = bg;
    ctx.fillRect(-16, -16, WORLD_W + 32, WORLD_H + 32);

    // Subtle ambient sun halo for depth (classic tactile warmth)
    const sun = ctx.createRadialGradient(WORLD_W * 0.72, WORLD_H * 0.24, 20, WORLD_W * 0.72, WORLD_H * 0.24, 340);
    sun.addColorStop(0, 'rgba(255, 248, 224, 0.22)');
    sun.addColorStop(1, 'rgba(255, 248, 224, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Level 5 Watchful Eye background tint when FREEZE!
    if (st.eye && !st.eye.permanentlyOff) {
      if (st.eye.phase === 'freeze') {
        ctx.fillStyle = 'rgba(204, 42, 42, 0.22)';
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      } else if (st.eye.phase === 'warn') {
        const pulse = 0.08 + Math.sin(game.time * 24) * 0.05;
        ctx.fillStyle = `rgba(255, 196, 61, ${pulse})`;
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      }
    }

    // 2. Wall stencil hints (minimal diegetic words painted lightly into background)
    if (lvl.hint) {
      ctx.save();
      ctx.font = '800 22px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = pal.subtle;
      ctx.fillText(lvl.hint, WORLD_W / 2, 178);
      ctx.restore();
    }

    // Faint level title watermark in background
    ctx.save();
    ctx.font = '800 62px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 244, 223, 0.08)';
    ctx.fillText(lvl.name, WORLD_W / 2, 130);
    ctx.restore();

    // 3. Sliding Pit track groove (Level 1)
    if (st.slidingPit) {
      const sp = st.slidingPit;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(sp.minX, sp.floorY + 12, sp.maxX + sp.w - sp.minX, 12);
      ctx.strokeStyle = 'rgba(255,244,220,0.18)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sp.minX, sp.floorY + 18);
      ctx.lineTo(sp.maxX + sp.w, sp.floorY + 18);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 4. Static & dynamic solid geometry
    const solids = game.getActiveSolids();
    for (const s of solids) {
      if (s.kind === 'invisible') continue;
      if (s.kind === 'fake-gap') {
        this.drawFakeGap(ctx, s.gapRef, pal);
        continue;
      }
      if (s.kind === 'crumble-tile') {
        this.drawCrumbleTile(ctx, s.tileRef, pal);
        continue;
      }
      if (s.kind === 'ferry') {
        this.drawFerry(ctx, s, pal, st.eye);
        continue;
      }
      if (s.kind === 'pause-block') {
        // Drawn separately as the Pause trap block
        continue;
      }
      if (s.kind === 'badge-platform') {
        // Drawn separately as LEVEL 7 badge
        continue;
      }

      ctx.fillStyle = pal.fg;
      ctx.fillRect(s.x, s.y, s.w, s.h);

      // Subtle bevel edge highlight so surfaces pop crisply
      if (s.kind !== 'wall' && s.kind !== 'ceiling') {
        ctx.fillStyle = pal.fgHighlight;
        ctx.fillRect(s.x, s.y, s.w, 5);
      } else if (s.kind === 'ceiling') {
        ctx.fillStyle = pal.fgHighlight;
        ctx.fillRect(s.x, s.y + s.h - 5, s.w, 5);
      }
    }

    // Decoy gap dashed markings (Levels 8 & 15 — look identical to fake gaps, but ARE REAL PITS!)
    if (lvl.decoyGapLines) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 244, 223, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
      for (const dg of lvl.decoyGapLines) {
        ctx.beginPath();
        ctx.moveTo(dg.x + 2, dg.y + 2);
        ctx.lineTo(dg.x + dg.w - 2, dg.y + 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Collapsed crumbling tiles dropping into dust
    for (const ct of st.crumblingTiles) {
      if (ct.collapsed && ct.collapseAnim < 1) {
        const drop = ct.collapseAnim * 85;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - ct.collapseAnim);
        ctx.fillStyle = pal.fg;
        ctx.fillRect(ct.x, ct.y + drop, ct.w, ct.h * 0.7);
        ctx.restore();
      }
    }

    // Mirror vertical seam (Levels 10 & 15 — crossing swaps Left & Right!)
    if (lvl.mirrorLineX) {
      const mx = lvl.mirrorLineX;
      ctx.save();
      const grad = ctx.createLinearGradient(mx - 16, 0, mx + 16, 0);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(0.5, st.mirrorFlash > 0 ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.22)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(mx - 16, 0, 32, WORLD_H);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx, 0);
      ctx.lineTo(mx, 420);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '800 13px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillText('⇄', mx, 198);
      ctx.restore();
    }

    // Level 2 air-scrolling floor tread seams (quietly move backward while airborne!)
    if (lvl.airScrollFloor) {
      const off = st.airScrollOffset % 36;
      ctx.fillStyle = 'rgba(255, 234, 210, 0.14)';
      for (let x = 26 - off; x < WORLD_W - 26; x += 36) {
        if (x > 406 && x < 498) continue;
        ctx.fillRect(x, 428, 12, 4);
        ctx.fillRect(x + 10, 444, 8, 3);
      }
      if (!game.player.onGround) {
        // Subtle backward chevron hint when drifting in air
        ctx.strokeStyle = 'rgba(255, 234, 210, 0.28)';
        ctx.lineWidth = 2;
        for (let x = 100 - off; x < 390; x += 72) {
          ctx.beginPath();
          ctx.moveTo(x + 10, 412);
          ctx.lineTo(x + 2, 406);
          ctx.lineTo(x + 10, 400);
          ctx.stroke();
        }
      }
    }

    // Collapsed fake gaps show a crumbling drop visual
    for (const g of st.fakeGaps) {
      if (g.collapsed) {
        const drop = g.collapseAnim * 70;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - g.collapseAnim);
        ctx.fillStyle = pal.fg;
        ctx.fillRect(g.x, g.y + drop, g.w / 2 - 4, 12);
        ctx.fillRect(g.x + g.w / 2 + 4, g.y + drop * 1.15, g.w / 2 - 4, 12);
        ctx.restore();
      }
    }

    // 5. Level 5 Ferry track rail
    if (lvl.ferryPlatform) {
      ctx.strokeStyle = 'rgba(26, 36, 24, 0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(42, 434);
      ctx.lineTo(406, 434);
      ctx.stroke();
    }

    // 6. Spikes
    for (const s of st.spikes) {
      if (!s.active || s.hiddenSafe) continue;
      this.drawSpikeRow(ctx, s.x, s.y, s.w, s.h, s.dir, pal.fg, s.count);
    }

    // Level 4 eruption spike on death
    if (st.stillSpikePopup) {
      this.drawSpikeRow(ctx, st.stillSpikePopup.x, st.stillSpikePopup.y, 28, 24, 'up', '#8e1e1e', 1);
    }

    // 7. THE LONE SPIKE (still on L1–L5, FINALLY moves on L6!)
    if (st.loneSpike) {
      this.drawLoneSpike(ctx, st.loneSpike, pal, game.time);
    }

    // 8. Swap Control Coins
    for (const c of st.swapCoins) {
      if (c.collected) continue;
      this.drawSwapCoin(ctx, c, game.time, pal);
    }

    // 8b. Tiny Hidden Gem (6 total across Levels 1–6 trigger "THE SNAP"!)
    if (st.hiddenGem && !st.hiddenGem.collected) {
      this.drawHiddenGem(ctx, st.hiddenGem, game.time);
    }

    // 9. Doors
    for (const d of st.doors) {
      if (d.hidden) continue;
      this.drawDoor(ctx, d, pal, game.time);
    }

    // 10. Level 7 / 14 True Victory Portal (after banner collapse!)
    if (st.banner?.portal) {
      this.drawVictoryPortal(ctx, st.banner.portal, game.time);
    }

    // 11. Echo Spikes + subtle dotted ghost trail (1.0s delayed player path!)
    if (st.echoActive && st.echoHistory.length > 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 244, 223, 0.26)';
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < st.echoHistory.length; i += 3) {
        const pt = st.echoHistory[i];
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
    for (const es of st.echoSpikes) {
      this.drawEchoSpike(ctx, es, pal, game.time);
    }

    // 12. Level 6 Falling Pause Button
    if (st.pauseTrap) {
      this.drawPauseTrap(ctx, st.pauseTrap, pal);
    }

    // 13. Player (with squash/stretch, blinking expressive eyes, gravity flip pips & stillness ring!)
    if (!game.player.dead) {
      this.drawPlayer(ctx, game.player, game);
    }

    // 14. Level 5 Watchful Eye Indicator
    if (st.eye) {
      this.drawWatchfulEye(ctx, st.eye, game.time);
    }

    // 15. Corner Level Number (becomes a solid bridge platform on Level 7; tap 6x for The Snap!)
    this.drawCornerBadge(ctx, game, pal);

    // 16. Death counter chip (top-left beside level badge)
    ctx.save();
    ctx.font = '700 14px "Space Mono", monospace';
    const deathsX = lvl.levelBadgePlatform ? 172 : 140;
    ctx.fillStyle = 'rgba(36, 24, 21, 0.62)';
    this.roundRect(ctx, deathsX, 24, 78, 30, 8);
    ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`× ${game.totalDeaths}`, deathsX + 39, 39.5);
    ctx.restore();

    // 16b. Tiny subtle 6-gem Easter Egg HUD strip (appears once you find >=1 gem or in Level 16!)
    if (game.gemsFound.size > 0 || lvl.id === 16) {
      const colors = ['#ff5a5f', '#ffab40', '#4cd98e', '#4da6ff', '#ffe066', '#f597da'];
      const gx = deathsX + 88;
      ctx.save();
      ctx.fillStyle = 'rgba(36, 24, 21, 0.54)';
      this.roundRect(ctx, gx, 24, 96, 30, 8);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const found = game.gemsFound.has(`gem-${i + 1}`);
        ctx.save();
        ctx.translate(gx + 13 + i * 14, 39);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = found ? colors[i] : 'rgba(255, 244, 223, 0.16)';
        ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
        ctx.restore();
      }
      ctx.restore();
    }

    // Controls swapped tiny status badge
    if (st.controlsSwapped) {
      ctx.save();
      const pulse = st.swapFlash > 0 ? 1 + Math.sin(game.time * 20) * 0.08 : 1;
      ctx.translate(WORLD_W / 2, 39);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(36, 24, 21, 0.85)';
      this.roundRect(ctx, -64, -14, 128, 28, 8);
      ctx.fill();
      ctx.font = '800 13px "Space Mono", monospace';
      ctx.fillStyle = '#ffe082';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⇄ INVERTED', 0, 1);
      ctx.restore();
    }

    // 17. Fake "LEVEL COMPLETE" Banner & falling letter hazards (Levels 7 & 14)
    if (st.banner && st.banner.phase !== 'hidden') {
      const floorY = typeof lvl.fakeCompleteBanner === 'object' ? lvl.fakeCompleteBanner.floorY : 388;
      this.drawFakeBanner(ctx, st.banner, pal, game.time, floorY);
    }

    // 18. Particles, confetti, floating pop text
    for (const pt of game.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }

    for (const c of game.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }

    for (const t of game.popTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life / (t.maxLife * 0.6)));
      ctx.font = '800 16px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(24, 15, 13, 0.72)';
      ctx.fillText(t.text, t.x + 1.5, t.y + 1.5);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }

    // 19. Transition veil
    if (game.transitionAlpha > 0) {
      ctx.fillStyle = `rgba(28, 19, 16, ${Math.min(1, game.transitionAlpha)})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // 20. Blinding white "THE SNAP" flash!
    if (game.snapFlash > 0) {
      ctx.fillStyle = `rgba(255, 252, 240, ${Math.min(1, game.snapFlash)})`;
      ctx.fillRect(-16, -16, WORLD_W + 32, WORLD_H + 32);
    }

    ctx.restore();
  }

  drawFakeGap(ctx, g, pal) {
    // Looks like a real pit gap — subtle whisper of dashed paint so observant players catch the tell!
    ctx.save();
    ctx.strokeStyle = g.wasBetrayedBefore
      ? 'rgba(196, 48, 48, 0.55)'
      : 'rgba(255, 244, 223, 0.22)';
    ctx.lineWidth = g.wasBetrayedBefore ? 2.5 : 1.5;
    ctx.setLineDash(g.wasBetrayedBefore ? [4, 4] : [6, 8]);
    ctx.beginPath();
    ctx.moveTo(g.x + 2, g.y + 2);
    ctx.lineTo(g.x + g.w - 2, g.y + 2);
    ctx.stroke();
    ctx.restore();

    if (g.stepped) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 244, 223, 0.22)';
      ctx.fillRect(g.x, g.y, g.w, 6);
      ctx.restore();
    }
  }

  drawCrumbleTile(ctx, ct, pal) {
    ctx.save();
    const ox = ct.shakeX || 0;
    ctx.fillStyle = ct.timer > 0.65 ? '#9e3326' : pal.fg;
    this.roundRect(ctx, ct.x + ox, ct.y, ct.w, ct.h, 4);
    ctx.fill();
    ctx.fillStyle = ct.timer > 0.3 ? '#ff9f43' : pal.fgHighlight;
    ctx.fillRect(ct.x + ox + 2, ct.y + 2, ct.w - 4, 4);
    if (ct.timer > 0.15) {
      // Hairline glowing cracks intensifying as tile nears breaking
      ctx.strokeStyle = `rgba(255, 224, 130, ${Math.min(1, ct.timer * 1.1)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ct.x + ox + ct.w * 0.25, ct.y + 2);
      ctx.lineTo(ct.x + ox + ct.w * 0.5, ct.y + ct.h * 0.55);
      ctx.lineTo(ct.x + ox + ct.w * 0.78, ct.y + ct.h - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawHiddenGem(ctx, gem, time) {
    const bob = Math.sin(time * 4.5) * 4;
    const pulse = 1 + Math.sin(time * 6) * 0.12;
    ctx.save();
    ctx.translate(gem.x, gem.y + bob);
    ctx.scale(pulse, pulse);
    // Soft radiant glow
    ctx.fillStyle = gem.color;
    ctx.globalAlpha = 0.26;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Crisp faceted diamond
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = gem.color;
    ctx.fillRect(-6.5, -6.5, 13, 13);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(-4.5, -4.5, 4.5, 4.5);
    ctx.restore();
  }

  drawFerry(ctx, s, pal, eye) {
    ctx.fillStyle = pal.fg;
    this.roundRect(ctx, s.x, s.y, s.w, s.h, 5);
    ctx.fill();
    ctx.fillStyle = eye && eye.phase === 'freeze' ? '#ff6b6b' : pal.accent;
    ctx.fillRect(s.x + 6, s.y + 3, s.w - 12, 4);
  }

  drawSpikeRow(ctx, x, y, w, h, dir, color, explicitCount) {
    const count = explicitCount || Math.max(1, Math.round(w / 24));
    ctx.fillStyle = color;
    const sw = w / count;
    for (let i = 0; i < count; i++) {
      const bx = x + i * sw;
      ctx.beginPath();
      if (dir === 'up') {
        ctx.moveTo(bx, y + h);
        ctx.lineTo(bx + sw / 2, y);
        ctx.lineTo(bx + sw, y + h);
      } else if (dir === 'down') {
        ctx.moveTo(bx, y);
        ctx.lineTo(bx + sw / 2, y + h);
        ctx.lineTo(bx + sw, y);
      } else if (dir === 'left') {
        ctx.moveTo(bx + sw, y);
        ctx.lineTo(bx, y + h / 2);
        ctx.lineTo(bx + sw, y + h);
      } else {
        ctx.moveTo(bx, y);
        ctx.lineTo(bx + sw, y + h / 2);
        ctx.lineTo(bx, y + h);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  drawLoneSpike(ctx, ls, pal, time) {
    // Mounting bracket (always visible in exact same spot for L1–L6!)
    ctx.fillStyle = pal.fg;
    ctx.fillRect(ls.bracketX, ls.bracketY, ls.bracketW, ls.bracketH);
    ctx.fillStyle = ls.wakesUp && ls.state !== 'still' ? '#ff6b6b' : pal.fgHighlight;
    ctx.beginPath();
    ctx.arc(ls.bracketX + ls.bracketW / 2, ls.bracketY + ls.bracketH / 2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle tiny wake shudder when it FINALLY moves on Level 6
    const jx = ls.state === 'wake' ? Math.sin(time * 75) * 3 : 0;
    const dir = ls.flipped ? 'up' : 'down';
    const spikeColor = ls.state !== 'still' ? '#c83434' : pal.fg;
    this.drawSpikeRow(ctx, ls.x + jx, ls.y, ls.w, ls.h, dir, spikeColor, 1);

    // Give it two cheeky tiny angry eyes once it wakes up on Level 6!
    if (ls.state !== 'still') {
      const cx = ls.x + ls.w / 2 + jx;
      const cy = ls.flipped ? ls.y + ls.h - 7 : ls.y + 7;
      ctx.fillStyle = '#fff4dc';
      ctx.fillRect(cx - 5, cy - 2, 3, 3);
      ctx.fillRect(cx + 2, cy - 2, 3, 3);
    }
  }

  drawEchoSpike(ctx, es, pal, time) {
    ctx.save();
    ctx.translate(es.x + es.w / 2, es.y + es.h / 2);
    ctx.rotate(time * 5.2);
    ctx.fillStyle = '#1e1616';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(0, -14);
      ctx.lineTo(6, -4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawSwapCoin(ctx, c, time, pal) {
    const bob = Math.sin(time * 4) * 5;
    const spin = 0.65 + Math.abs(Math.cos(time * 3.2)) * 0.35;
    ctx.save();
    ctx.translate(c.x, c.y + bob);

    // Soft halo
    ctx.fillStyle = 'rgba(255, 224, 130, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, c.r + 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(spin, 1);
    ctx.fillStyle = '#ffcf4d';
    ctx.strokeStyle = pal.fg;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.fg;
    ctx.font = '800 13px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }

  drawDoor(ctx, d, pal, time) {
    ctx.save();

    if (d.mode === 'falling-door' && d.fallAngle !== 0) {
      // Pivot at bottom-left corner so door slams left toward player!
      ctx.translate(d.x, d.y + d.h);
      ctx.rotate(d.fallAngle);
      ctx.translate(-d.x, -(d.y + d.h));
    }

    // Little running legs for Runaway Door or Mimic Lunge Door!
    if ((d.mode === 'runaway' || d.mode === 'mimic-lunge') && Math.abs(d.vx) > 20) {
      const s = Math.sin(d.legsPhase) * 7;
      ctx.strokeStyle = pal.fg;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.x + 12, d.y + d.h - 2);
      ctx.lineTo(d.x + 12 + s, d.y + d.h + 6);
      ctx.moveTo(d.x + d.w - 12, d.y + d.h - 2);
      ctx.lineTo(d.x + d.w - 12 - s, d.y + d.h + 6);
      ctx.stroke();
    }

    // Arch door silhouette
    ctx.fillStyle = pal.fg;
    this.roundRect(ctx, d.x, d.y, d.w, d.h, 8);
    ctx.fill();

    // Inner glow panel
    const mimicAngry = d.mode === 'mimic-lunge' && (d.mimicState === 'telegraph' || d.mimicState === 'lunge');
    ctx.fillStyle =
      d.mode === 'fake-complete' || d.mimicState === 'exhausted'
        ? '#ffe082'
        : mimicAngry
        ? '#d94848'
        : pal.doorInner;
    this.roundRect(ctx, d.x + 6, d.y + 6, d.w - 12, d.h - 10, 5);
    ctx.fill();

    // Mimic front spikes during lunge!
    if (mimicAngry) {
      this.drawSpikeRow(ctx, d.x - 14, d.y + 8, 14, 44, 'left', '#ff6b6b', 3);
      ctx.fillStyle = '#fff4dc';
      ctx.fillRect(d.x + 10, d.y + 18, 6, 5);
      ctx.fillRect(d.x + 22, d.y + 18, 6, 5);
    }

    // Subtle sparkle on spotless fake door in Level 2 to lure players
    if (d.mode === 'trap') {
      const a = 0.28 + Math.sin(time * 5) * 0.16;
      ctx.strokeStyle = `rgba(255, 248, 220, ${a})`;
      ctx.lineWidth = 3;
      this.roundRect(ctx, d.x - 4, d.y - 4, d.w + 8, d.h + 8, 10);
      ctx.stroke();
    }

    // Doorknob
    ctx.fillStyle = pal.fg;
    ctx.beginPath();
    ctx.arc(d.x + d.w - 11, d.y + d.h / 2 + 2, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Runaway door cheeky eyes!
    if (d.mode === 'runaway') {
      const ex = d.x + d.w / 2;
      const ey = d.y + 20;
      ctx.fillStyle = pal.fg;
      ctx.fillRect(ex - 6, ey, 3.5, 4.5);
      ctx.fillRect(ex + 2.5, ey, 3.5, 4.5);
    }

    // Menacing spikes surrounding the REAL door in Level 2 (retract last second!)
    if (d.mode === 'retract-spikes' && d.retract > 0.02) {
      const ext = 18 * d.retract;
      ctx.fillStyle = pal.fg;
      // Top spikes
      for (let i = 0; i < 3; i++) {
        const sx = d.x + 4 + i * 11;
        ctx.beginPath();
        ctx.moveTo(sx, d.y);
        ctx.lineTo(sx + 5, d.y - ext);
        ctx.lineTo(sx + 10, d.y);
        ctx.fill();
      }
      // Left spikes
      for (let i = 0; i < 3; i++) {
        const sy = d.y + 8 + i * 16;
        ctx.beginPath();
        ctx.moveTo(d.x, sy);
        ctx.lineTo(d.x - ext, sy + 6);
        ctx.lineTo(d.x, sy + 12);
        ctx.fill();
      }
      // Right spikes
      for (let i = 0; i < 3; i++) {
        const sy = d.y + 8 + i * 16;
        ctx.beginPath();
        ctx.moveTo(d.x + d.w, sy);
        ctx.lineTo(d.x + d.w + ext, sy + 6);
        ctx.lineTo(d.x + d.w, sy + 12);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawVictoryPortal(ctx, pt, time) {
    ctx.save();
    const cx = pt.x + pt.w / 2;
    const cy = pt.y + pt.h / 2;
    const pulse = 1 + Math.sin(time * 7) * 0.06;

    // Golden aura
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 62);
    glow.addColorStop(0, 'rgba(255, 224, 130, 0.78)');
    glow.addColorStop(1, 'rgba(255, 224, 130, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 64, cy - 64, 128, 128);

    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#241815';
    this.roundRect(ctx, -pt.w / 2, -pt.h / 2, pt.w, pt.h, 12);
    ctx.fill();
    ctx.fillStyle = '#ffe082';
    this.roundRect(ctx, -pt.w / 2 + 6, -pt.h / 2 + 6, pt.w - 12, pt.h - 10, 8);
    ctx.fill();
    ctx.fillStyle = '#241815';
    ctx.font = '800 22px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, 2);
    ctx.restore();
  }

  drawPauseTrap(ctx, pt, pal) {
    // Faint dashed ghost outline showing where it detached from
    if (pt.state !== 'idle') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 244, 223, 0.28)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      this.roundRect(ctx, 462, 16, pt.w, pt.h, 10);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    const px = pt.x + pt.rattleX;
    ctx.fillStyle = pt.state === 'falling' ? '#c83434' : pal.fg;
    this.roundRect(ctx, px, pt.y, pt.w, pt.h, 10);
    ctx.fill();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.5;
    this.roundRect(ctx, px + 1.5, pt.y + 1.5, pt.w - 3, pt.h - 3, 9);
    ctx.stroke();

    // Pause bars ❚❚
    ctx.fillStyle = pal.accent;
    ctx.fillRect(px + pt.w / 2 - 8, pt.y + pt.h / 2 - 9, 5.5, 18);
    ctx.fillRect(px + pt.w / 2 + 2.5, pt.y + pt.h / 2 - 9, 5.5, 18);
    ctx.restore();
  }

  drawWatchfulEye(ctx, eye, time) {
    const cx = WORLD_W / 2;
    const cy = 62;
    ctx.save();

    if (eye.permanentlyOff) {
      ctx.globalAlpha = 0.45;
    }

    const bg =
      eye.phase === 'freeze'
        ? '#b92b2b'
        : eye.phase === 'warn'
        ? '#d98f2b'
        : 'rgba(26, 36, 24, 0.72)';
    ctx.fillStyle = bg;
    this.roundRect(ctx, cx - 72, cy - 22, 144, 44, 22);
    ctx.fill();

    // Eye icon
    const ex = cx - 36;
    ctx.fillStyle = '#fff4dc';
    if (eye.phase === 'safe') {
      // Closed calm eyelid
      ctx.strokeStyle = '#fff4dc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ex, cy - 2, 10, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(ex, cy, 13, eye.phase === 'warn' ? 5 : 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241815';
      const pupilSize = eye.phase === 'freeze' ? 5 + Math.sin(time * 20) * 0.6 : 4;
      ctx.beginPath();
      ctx.arc(ex, cy, pupilSize, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#fff4dc';
    ctx.font = '800 14px "Space Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const label = eye.permanentlyOff
      ? 'SAFE'
      : eye.phase === 'freeze'
      ? 'FREEZE!'
      : eye.phase === 'warn'
      ? 'HOLD...'
      : 'GO';
    ctx.fillText(label, cx - 12, cy + 1);
    ctx.restore();
  }

  drawCornerBadge(ctx, game, pal) {
    const bp = game.state.badgePlatform;
    const text = `LEVEL ${game.level.id}`;

    if (bp) {
      // Dashed hole left behind in top-left corner when LEVEL 7 detaches!
      if (bp.state !== 'corner') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 244, 223, 0.34)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        this.roundRect(ctx, bp.startX, bp.startY, bp.w, bp.h, 8);
        ctx.stroke();
        ctx.restore();
      }
      const jx = bp.state === 'shake' ? Math.sin(game.time * 80) * 3 : 0;
      ctx.save();
      ctx.fillStyle = pal.fg;
      this.roundRect(ctx, bp.x + jx, bp.y, bp.w, bp.h, 8);
      ctx.fill();
      ctx.strokeStyle = bp.state === 'corner' ? 'rgba(255, 244, 223, 0.48)' : pal.accent;
      ctx.lineWidth = 2;
      this.roundRect(ctx, bp.x + jx + 1, bp.y + 1, bp.w - 2, bp.h - 2, 7);
      ctx.stroke();
      ctx.fillStyle = pal.accent;
      ctx.font = '800 16px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bp.x + jx + bp.w / 2, bp.y + bp.h / 2 + 1);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.fillStyle = 'rgba(36, 24, 21, 0.72)';
    this.roundRect(ctx, 24, 24, 108, 30, 8);
    ctx.fill();
    if (game.badgeTapCount > 0 || game.level.id === 16) {
      ctx.strokeStyle = game.badgeTapCount > 0 ? '#ffe082' : 'rgba(255, 224, 130, 0.45)';
      ctx.lineWidth = game.badgeTapCount > 0 ? 2 : 1.5;
      this.roundRect(ctx, 24, 24, 108, 30, 8);
      ctx.stroke();
    }
    ctx.fillStyle = pal.accent;
    ctx.font = '800 14px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 78, 39.5);
    ctx.restore();
  }

  drawFakeBanner(ctx, b, pal, time, floorY = 388) {
    // Banner rail backing
    if (b.phase === 'celebrate' || b.phase === 'shake') {
      const sy = b.phase === 'shake' ? Math.sin(time * 90) * 4 : 0;
      ctx.save();
      ctx.fillStyle = '#241815';
      this.roundRect(ctx, WORLD_W / 2 - 270, 76 + sy, 540, 68, 14);
      ctx.fill();
      ctx.strokeStyle = b.phase === 'shake' ? '#ff6b6b' : '#ffe082';
      ctx.lineWidth = 3;
      this.roundRect(ctx, WORLD_W / 2 - 268, 78 + sy, 536, 64, 13);
      ctx.stroke();
      ctx.restore();
    }

    for (const l of b.letters) {
      if (l.ch === ' ') continue;

      if (l.state === 'banner') {
        const sy = b.phase === 'shake' ? Math.sin(time * 90 + l.homeX) * 4 : 0;
        ctx.save();
        ctx.fillStyle = b.phase === 'shake' ? '#ff8a65' : '#ffe082';
        ctx.font = '800 38px "Bricolage Grotesque", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(l.ch, l.homeX, l.homeY + sy);
        ctx.restore();
      } else if (l.state === 'warn') {
        // Clear fair warning shadow directly on the floor!
        ctx.save();
        const prog = 1 - Math.max(0, l.warnTimer / 0.30);
        ctx.fillStyle = `rgba(196, 40, 40, ${0.25 + prog * 0.45})`;
        ctx.beginPath();
        ctx.ellipse(l.targetX, floorY, 12 + prog * 8, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle falling letter hovering at top
        ctx.fillStyle = '#ff6b6b';
        ctx.font = '800 38px "Bricolage Grotesque", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(l.ch, l.targetX, 112 + Math.sin(time * 60) * 3);
        ctx.restore();
      } else if (l.state === 'falling' || l.state === 'landed') {
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.rot);
        ctx.fillStyle = l.state === 'falling' ? '#241815' : 'rgba(36, 24, 21, 0.52)';
        this.roundRect(ctx, -l.w / 2, -l.h / 2, l.w, l.h, 6);
        ctx.fill();
        ctx.fillStyle = l.state === 'falling' ? '#ff6b6b' : '#ffe082';
        ctx.font = '800 28px "Bricolage Grotesque", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(l.ch, 0, 1);
        ctx.restore();
      }
    }
  }

  drawPlayer(ctx, p, game) {
    const pal = game.level.palette;
    const cx = p.x + p.w / 2;
    const baseY = p.gravDir === 1 ? p.y + p.h : p.y;

    // Level 4 rising stillness warning ring under feet!
    if (game.level.stillnessKills && game.state.stillTimer > 0.08) {
      const ratio = Math.min(1, game.state.stillTimer / game.level.stillnessKills.grace);
      ctx.save();
      ctx.strokeStyle = ratio > 0.65 ? '#ff3b30' : '#ffcf4d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 2, 18 * (1 - ratio * 0.2), 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(220, 40, 40, ${ratio * 0.55})`;
      ctx.fillRect(p.x - 2, baseY - 2, p.w + 4, 5);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(p.squashX, p.squashY * p.gravDir);

    // Animated tiny legs
    const stride = p.onGround && Math.abs(p.vx) > 25 ? Math.sin(p.runAnim) * 4.5 : 0;
    ctx.strokeStyle = pal.fg;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(-5 + stride, 0);
    ctx.moveTo(5, -5);
    ctx.lineTo(5 - stride, 0);
    ctx.stroke();

    // Body silhouette
    ctx.fillStyle = pal.fg;
    this.roundRect(ctx, -p.w / 2, -p.h + 1, p.w, p.h - 4, 7);
    ctx.fill();

    // Subtle rim highlight
    ctx.fillStyle = pal.fgHighlight;
    this.roundRect(ctx, -p.w / 2 + 2, -p.h + 3, p.w - 4, 5, 3);
    ctx.fill();

    // Expressive blinking / surprised eyes!
    const eyeOffX = p.facing * 3;
    const eyeY = -p.h + 12;
    const blinking = p.blinkTimer < 0;
    const eyeH = blinking ? 1.5 : p.surprised > 0 ? 6.5 : 5;
    const eyeW = p.surprised > 0 ? 5.5 : 4.5;

    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.ellipse(-4.5 + eyeOffX, eyeY, eyeW / 2, eyeH / 2, 0, 0, Math.PI * 2);
    ctx.ellipse(4.5 + eyeOffX, eyeY, eyeW / 2, eyeH / 2, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!blinking) {
      ctx.fillStyle = pal.fg;
      ctx.beginPath();
      ctx.arc(-4.5 + eyeOffX + p.facing * 0.9, eyeY, 1.3, 0, Math.PI * 2);
      ctx.arc(4.5 + eyeOffX + p.facing * 0.9, eyeY, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Level 3 subtle gravity-flip parity pips right above player!
    if (game.level.flipOnSecondJump) {
      const nextIsFlip = p.jumpCount % 2 === 1;
      const py = p.gravDir === 1 ? p.y - 12 : p.y + p.h + 12;
      ctx.save();
      for (let i = 0; i < 2; i++) {
        ctx.fillStyle = i === 0 || nextIsFlip ? '#fff4dc' : 'rgba(255,244,223,0.28)';
        ctx.strokeStyle = pal.fg;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx - 6 + i * 12, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}
