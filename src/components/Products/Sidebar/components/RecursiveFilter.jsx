export const RecursiveFilter = ({
  node,
  level = 0,
  activeNode,
  setActiveNode,
  selectedItem,
  setSelectedItem,
}) => {
  const isActive = activeNode === node.id;

  return (
    <div style={{ marginLeft: level * 10 }}>
      {/* NODE HEADER */}
      <button
        onClick={() =>
          setActiveNode(isActive ? null : node.id)
        }
        className="w-full flex justify-between rounded-lg px-2 py-2 text-left text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors cursor-pointer"
      >
        {node.name}
        {node.children?.length > 0 && (
          <span className="text-gray-500 dark:text-gray-400">{isActive ? "−" : "+"}</span>
        )}
      </button>

      {/* CHILDREN */}
      {isActive && node.children?.length > 0 && (
        <div className="ml-3">
          {node.children.map((child) => (
            <RecursiveFilter
              key={child.id}
              node={child}
              level={level + 1}
              activeNode={activeNode}
              setActiveNode={setActiveNode}
              selectedItem={selectedItem}
              setSelectedItem={setSelectedItem}
            />
          ))}
        </div>
      )}

      {/* LEAF NODE (checkbox) */}
      {(!node.children || node.children.length === 0) && (
        <label className="flex items-center gap-2 ml-3 py-1 text-sm text-gray-600 dark:text-gray-400 hover:text-foreground cursor-pointer transition-colors">
          <input
            type="checkbox"
            className="h-4 w-4 accent-yellow-500 cursor-pointer"
            checked={selectedItem === node.id}
            onChange={() => setSelectedItem(node.id)}
          />
          {node.name}
        </label>
      )}
    </div>
  );
};