export class Stack {
  constructor(){ this.matrixStack=[]; }
  pushMatrix(m){ this.matrixStack.push(new Matrix4(m)); }
  popMatrix(){ return this.matrixStack.pop(); }
  peekMatrix(){ return new Matrix4(this.matrixStack[this.matrixStack.length-1]); }
  empty(){ this.matrixStack=[]; }
}
