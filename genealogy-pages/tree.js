// IDs 1–100 form the archive chain. The digital branch grows independently.
function growTree(random) {
  const nodes = [{parent:null,depth:0,children:[],branch:'root'}];
  function add(parent,branch) {
    const id=nodes.length;
    nodes[parent].children.push(id);
    nodes.push({parent,branch,depth:nodes[parent].depth+1,children:[]});
    return id;
  }
  for(let i=0;i<100;i++) add(i,'save');
  const first=add(0,'digital');
  nodes[first].pending=true;
  positionDigitalRows(nodes, first);
  return nodes;
}

function positionDigitalRows(nodes, first) {
  let row = 0;
  const stack = [[first, false]];
  while (stack.length) {
    const [id, visited] = stack.pop();
    const node = nodes[id];
    if (!node.children.length) { node.row = row++; continue; }
    if (visited) {
      node.row = (nodes[node.children[0]].row + nodes[node.children.at(-1)].row) / 2;
    } else {
      stack.push([id, true]);
      for (let i=node.children.length-1; i>=0; i--) stack.push([node.children[i], false]);
    }
  }
}
