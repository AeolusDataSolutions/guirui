export default function Wordmark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="54 30 492 134"
      width={492}
      height={134}
      className={className ? `overflow-visible ${className}` : "overflow-visible"}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <use href="/images/brand/guirui-wordmark.svg#guirui-wordmark" />
    </svg>
  )
}
