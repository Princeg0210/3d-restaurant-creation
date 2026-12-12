/**
 * On-screen walk control for touch screens: a thumb pad that feeds the same
 * movement code the WASD keys use. Push up to walk forward, sideways to
 * strafe. Drag-to-look on the scene itself is untouched, and tapping a table
 * still opens it, so the pad only takes the pointer while you are holding it.
 */
const TRAVEL = 44; // pixels the knob can travel from the centre

export function createJoystick(walker) {
  const el = document.createElement('div');
  el.className = 'joystick';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="joystick-ring"></div><div class="joystick-knob"></div><span class="joystick-label">Walk</span>';
  document.body.appendChild(el);

  const knob = el.querySelector('.joystick-knob');
  let pointerId = null;

  const apply = (dx, dy) => {
    walker.stick.x = dx;
    walker.stick.y = dy;
    knob.style.transform = `translate(${dx * TRAVEL}px, ${dy * TRAVEL}px)`;
  };

  const release = () => {
    pointerId = null;
    apply(0, 0);
    el.classList.remove('active');
  };

  const track = (e) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / TRAVEL;
    let dy = (e.clientY - cy) / TRAVEL;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    apply(dx, dy);
  };

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    pointerId = e.pointerId;
    try { el.setPointerCapture(pointerId); } catch { /* synthetic or already gone */ }
    el.classList.add('active');
    track(e);
  });
  el.addEventListener('pointermove', track);
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', release);
  window.addEventListener('blur', release);

  return { el, release, apply };
}
