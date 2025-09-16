import { defineStore } from 'pinia'

export const useAppStore = defineStore('app', {
    state: () => ({
        user: null as null | { id: string; name: string; dept?: string },
    }),
    actions: {
        setUser(u: any) { this.user = u }
    }
})
