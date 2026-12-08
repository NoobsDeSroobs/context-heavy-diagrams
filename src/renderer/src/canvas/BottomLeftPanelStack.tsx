// The Legend, Highlights and Visibility sets panels open in this one column beside the canvas
// controls, bottom to top in the order they are given, so none covers another. The CSS gives each
// panel a share of the column's height in proportion to its own height when they do not all fit.
export default function BottomLeftPanelStack({
  children
}: {
  children: React.ReactNode
}): React.JSX.Element {
  return <div className="bottom-left-panel-stack">{children}</div>
}
