import { defineStore } from 'pinia'

export const useUIStore = defineStore('ui', {
  state: () => ({
    sidebarCollapsed: false,
    drawerVisible: false,
  }),
  actions: {
    setSidebarCollapsed(value: boolean) {
      this.sidebarCollapsed = value
    },
    setDrawerVisible(value: boolean) {
      this.drawerVisible = value
    },
    toggleDrawer() {
      this.drawerVisible = !this.drawerVisible
    },
  },
})
