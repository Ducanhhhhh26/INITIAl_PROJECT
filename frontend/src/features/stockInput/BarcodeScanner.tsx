export function BarcodeScanner({
  scan,
}: {
  scan: (value: string) => Promise<boolean>
}) {
  return (
    <label className="block">
      Mã vạch
      <input
        className="field"
        autoFocus
        autoComplete="off"
        placeholder="Quét hoặc nhập rồi nhấn Enter"
        onKeyDown={async (e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.repeat) return
          e.preventDefault()
          const value = e.currentTarget.value.trim()
          const field = e.currentTarget
          if (await scan(value)) field.value = ''
          if (document.activeElement !== field)
            requestAnimationFrame(() => {
              field.focus()
              field.select()
            })
        }}
      />
    </label>
  )
}
