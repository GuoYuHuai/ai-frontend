import axios from 'axios'

export const http = axios.create({
    baseURL: '/ai/api',          // 统一前缀
    withCredentials: true,       // 携带 ai_session Cookie
    timeout: 30000
})

// 统一错误提示（可按需优化）
http.interceptors.response.use(
    r => r,
    e => {
        console.error(e)
        alert(e?.response?.data?.message || '请求失败')
        return Promise.reject(e)
    }
)
