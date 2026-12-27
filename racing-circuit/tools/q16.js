(() => {
  const a = window.__app, T = a.THREE, t = a.track;
  const p = t.posAt(150, -60, 0);
  const camPos = new T.Vector3(p.x - 90, p.y + 34, p.z + 95);
  const q = t.posAt(120, 0, 0);
  const dir = new T.Vector3(q.x - camPos.x, q.y - camPos.y, q.z - camPos.z).normalize();
  const out = [];
  for (const ang of [0, -0.35, -0.7, -1.0]) {
    const d = dir.clone().applyAxisAngle(new T.Vector3(0, 1, 0), ang);
    const ray = new T.Raycaster(camPos, d, 0, 6000);
    const hits = ray.intersectObjects(a.scene.children, true).slice(0, 3).map(h => ({
      dist: Math.round(h.distance), col: h.object.material && h.object.material.color ? '#' + h.object.material.color.getHexString() : null,
      metal: h.object.material && h.object.material.metalness, y: +h.point.y.toFixed(1),
      tris: Math.round((h.object.geometry.index ? h.object.geometry.index.count : h.object.geometry.attributes.position.count) / 3),
      scale: h.object.scale ? h.object.scale.toArray().map(v => Math.round(v)) : null,
    }));
    out.push({ ang: +ang.toFixed(2), hits });
  }
  return out;
})()
