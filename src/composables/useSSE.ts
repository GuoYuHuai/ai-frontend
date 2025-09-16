export function useSSE(url: string, onChunk: (data: any) => void) {
    const es = new EventSource(url, { withCredentials: true })
    es.onmessage = (e) => {
        try { onChunk(JSON.parse(e.data)) }
        catch { onChunk(e.data) }
    }
    es.onerror = () => { try { es.close() } catch {} }
    return () => es.close()
}
