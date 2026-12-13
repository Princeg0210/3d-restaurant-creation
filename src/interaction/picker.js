import * as THREE from 'three';
import { tableById, zoneById, seatTaken } from '../data/tables.js';
import { inr } from '../data/tables.js';

/**
 * Hover + click picking. A click (press and release with little movement)
 * selects a table or chair; clicking the floor walks there.
 */
export class Picker {
  constructor({ camera, dom, hits, walker, floor, sea, onSelect, onKiosk, onMenu, onOutlet, onKioskScreen, tooltipEl }) {
    this.camera = camera;
    this.dom = dom;
    this.hits = hits;
    this.walker = walker;
    this.floor = floor;
    this.sea = sea;
    this.onSelect = onSelect;
    this.onKiosk = onKiosk;
    this.onMenu = onMenu;
    this.onOutlet = onOutlet;
    this.onKioskScreen = onKioskScreen;
    this.tooltip = tooltipEl;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.hoverTimer = 0;
    this.hovered = null;
    this.hasPointer = false; // no hover raycast until the pointer has actually moved

    this.downX = 0;
    this.downY = 0;
    this.downT = 0;

    dom.addEventListener('pointerdown', (e) => {
      this.downX = e.clientX;
      this.downY = e.clientY;
      this.downT = performance.now();
    });
    dom.addEventListener('pointerup', (e) => {
      const moved = Math.abs(e.clientX - this.downX) + Math.abs(e.clientY - this.downY);
      // a press that did not move is a tap, even if a slow frame delays the
      // pointerup past a second (which happens on phones under load)
      if (moved > 8) return; // that was a look-drag, not a click
      this.setPointer(e); // a tap with no pointermove first (touch) still needs the position
      this.handleClick(e);
    });
    dom.addEventListener('pointermove', (e) => {
      this.setPointer(e);
      this.hasPointer = true;
      if (this.tooltip) {
        this.tooltip.style.left = e.clientX + 16 + 'px';
        this.tooltip.style.top = e.clientY + 12 + 'px';
      }
    });
    dom.addEventListener('pointerleave', () => this.showTooltip(null));
  }

  setPointer(e) {
    const r = this.dom.getBoundingClientRect();
    this.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  }

  raycastTable() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.hits, false)[0];
    if (!hit) return null;
    if (hit.object.userData.kiosk) return { kiosk: true };
    if (hit.object.userData.menu) return { menu: true };
    if (hit.object.userData.kioskScreen) return { kioskScreen: hit.object.userData.kioskScreen, uv: hit.uv || null };
    if (hit.object.userData.outlet) return { outlet: hit.object.userData.outlet };
    const id = hit.object.userData.tableId;
    if (!id) return null;
    const table = tableById(id);
    if (!table) return null;
    const seat = hit.object.userData.seat || null;
    return { table, seat };
  }

  handleClick(e) {
    this.setPointer(e);
    const hit = this.raycastTable();
    if (hit && hit.kiosk) {
      if (this.onKiosk) this.onKiosk();
      return;
    }
    if (hit && hit.menu) {
      if (this.onMenu) this.onMenu();
      return;
    }
    if (hit && hit.kioskScreen) {
      if (this.onKioskScreen) this.onKioskScreen(hit.kioskScreen, hit.uv);
      return;
    }
    if (hit && hit.outlet) {
      if (this.onOutlet) this.onOutlet(hit.outlet);
      return;
    }
    if (hit) {
      this.onSelect(hit.table, hit.seat);
      return;
    }
    // otherwise walk to the clicked floor point
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [this.floor].filter(Boolean);
    const floorHit = this.raycaster.intersectObjects(targets, false)[0];
    if (floorHit) this.walker.walkTo(floorHit.point);
  }

  update(dt) {
    if (!this.hasPointer) return;
    this.hoverTimer += dt;
    if (this.hoverTimer < 0.08) return;
    this.hoverTimer = 0;
    const hit = this.raycastTable();
    const key = hit
      ? (hit.kiosk ? 'kiosk' : hit.menu ? 'menu' : hit.kioskScreen ? 'kiosk-screen-' + hit.kioskScreen : hit.outlet ? 'outlet-' + hit.outlet : hit.table.id + ':' + (hit.seat || 0))
      : null;
    if (key !== this.hovered) {
      this.hovered = key;
      this.showTooltip(hit);
    }
  }

  showTooltip(hit) {
    if (!this.tooltip) return;
    if (!hit) {
      this.tooltip.classList.remove('visible');
      return;
    }
    if (hit.kiosk) {
      this.tooltip.innerHTML = '<strong>Self-order kiosk</strong><span>Tap the screen to book a table</span>';
      this.tooltip.classList.add('visible');
      return;
    }
    if (hit.menu) {
      this.tooltip.innerHTML = '<strong>Menu</strong><span>Tap the card to read the full menu</span>';
      this.tooltip.classList.add('visible');
      return;
    }
    if (hit.kioskScreen) {
      this.tooltip.innerHTML = '<strong>Self-order kiosk</strong><span>Tap the screen to order here</span>';
      this.tooltip.classList.add('visible');
      return;
    }
    if (hit.outlet) {
      this.tooltip.innerHTML = '<strong>Counter</strong><span>Tap to order here</span>';
      this.tooltip.classList.add('visible');
      return;
    }
    const table = hit.table;
    const zone = zoneById(table.zone);
    const seatLine = hit.seat
      ? '<span class="seat-line">Seat ' + hit.seat + ' · ' +
        (seatTaken(table, hit.seat) ? 'taken' : 'free') + '</span>'
      : '';
    this.tooltip.innerHTML =
      '<strong>' + zone.name + ' · Table ' + table.id + '</strong>' +
      '<span>' + table.seats + ' seats · ' + inr(table.minSpend) + ' min spend</span>' +
      seatLine +
      '<span class="' + (table.available ? 'free' : 'taken') + '">' +
      (table.available ? 'Free' : 'Occupied') + '</span>';
    this.tooltip.classList.add('visible');
  }
}
