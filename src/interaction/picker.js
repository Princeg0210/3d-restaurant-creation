import * as THREE from 'three';
import { tableById, zoneById } from '../data/tables.js';
import { inr } from '../data/tables.js';

/**
 * Hover + click picking. A click (press and release with little movement)
 * selects a table or chair; clicking the floor walks there.
 */
export class Picker {
  constructor({ camera, dom, hits, walker, floor, sea, onSelect, tooltipEl }) {
    this.camera = camera;
    this.dom = dom;
    this.hits = hits;
    this.walker = walker;
    this.floor = floor;
    this.sea = sea;
    this.onSelect = onSelect;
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
    const id = hit.object.userData.tableId;
    return id ? tableById(id) : null;
  }

  handleClick(e) {
    this.setPointer(e);
    const table = this.raycastTable();
    if (table) {
      this.onSelect(table);
      return;
    }
    // otherwise walk to the clicked floor point
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [this.floor].filter(Boolean);
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    if (hit) this.walker.walkTo(hit.point);
  }

  update(dt) {
    if (!this.hasPointer) return;
    this.hoverTimer += dt;
    if (this.hoverTimer < 0.08) return;
    this.hoverTimer = 0;
    const table = this.raycastTable();
    if (table !== this.hovered) {
      this.hovered = table;
      this.showTooltip(table);
    }
  }

  showTooltip(table) {
    if (!this.tooltip) return;
    if (!table) {
      this.tooltip.classList.remove('visible');
      return;
    }
    const zone = zoneById(table.zone);
    this.tooltip.innerHTML =
      '<strong>' + zone.name + ' · Table ' + table.id + '</strong>' +
      '<span>' + table.seats + ' seats · ' + inr(table.minSpend) + ' min spend</span>' +
      '<span class="' + (table.available ? 'free' : 'taken') + '">' +
      (table.available ? 'Free' : 'Occupied') + '</span>';
    this.tooltip.classList.add('visible');
  }
}
