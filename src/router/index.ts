import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'  // 👈 纯类型用 type-only

const routes: RouteRecordRaw[] = [
    { path: '/',        component: () => import('../pages/Mini.vue') },
    { path: '/full',    component: () => import('../pages/Full.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' }
]

export default createRouter({
    history: createWebHistory('/ai/'),   // 重点：与 Vite base 一致
    routes
})
