export function hexToRgb(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Ungültige Farbe');
  return [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
}
export function normalizeRotation(angle) { return ((angle % 360) + 360) % 360; }
export function offsetDown(x,y,angle,distance) {
  const rad=angle*Math.PI/180;
  return [x+Math.sin(rad)*distance,y-Math.cos(rad)*distance];
}
export function pageMove(pages,from,to) {
  if (from<0 || to<0 || from>=pages.length || to>=pages.length) return [...pages];
  const result=[...pages]; const [page]=result.splice(from,1); result.splice(to,0,page); return result;
}
