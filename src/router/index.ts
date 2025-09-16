import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: { path: '/full', query: { tab: 'qa' } },
  },
  {
    path: '/full',
    name: 'Full',
    component: () => import('@/pages/Full.vue'),
  },
  {
    path: '/session/:id',
    name: 'SessionDetail',
    component: () => import('@/pages/Full.vue'),
  },
  {
    path: '/mini',
    name: 'Mini',
    component: () => import('@/pages/Mini.vue'),
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/full',
  },
]

export default createRouter({
  history: createWebHistory('/ai/'),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})
