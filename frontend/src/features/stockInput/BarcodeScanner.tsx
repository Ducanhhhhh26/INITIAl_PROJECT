export function BarcodeScanner({ scan }: { scan: (value: string) => void }) {
  return (
    <label className="block">
      Mã vạch
      <input
        className="field"
        autoFocus
        autoComplete="off"
        placeholder="Quét hoặc nhập rồi nhấn Enter"
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.repeat) return
          e.preventDefault()
          const value = e.currentTarget.value.trim()
          e.currentTarget.value = ''
          scan(value)
        }}
      />
    </label>
  )
}
