<template>
  <el-row :gutter="12">
    <el-col :span="10">
      <el-card>
        <template #header>发起对话</template>
        <el-input
            v-model="question"
            type="textarea"
            :rows="5"
            placeholder="问点什么…"
        />
        <div style="margin-top:8px;display:flex;gap:8px">
          <el-button type="primary" @click="ask" :loading="loading">发送</el-button>
          <el-button @click="goFull">进入完整界面</el-button>
        </div>
      </el-card>

      <el-card style="margin-top:12px">
        <template #header>最近会话</template>
        <el-skeleton v-if="loadingList" :rows="3" animated/>
        <el-empty v-else-if="sessions.length===0" description="暂无会话"/>
        <el-timeline v-else>
          <el-timeline-item
              v-for="s in sessions" :key="s.id"
              :timestamp="s.updatedAt" placement="top">
            {{ s.title || s.id }}
          </el-timeline-item>
        </el-timeline>
      </el-card>
    </el-col>

    <el-col :span="14">
      <el-card>
        <template #header>流式输出</template>
        <div style="white-space:pre-wrap;min-height:260px">{{ streamText }}</div>
      </el-card>
    </el-col>
  </el-row>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { http } from '../utils/http'
import { useSSE } from '../composables/useSSE'

const router = useRouter()
const question = ref('')
const streamText = ref('')
const loading = ref(false)
const loadingList = ref(false)
const sessions = ref<any[]>([])

let stopSSE: null | (() => void) = null

async function loadSessions() {
  loadingList.value = true
  try {
    const { data } = await http.get('/session/list', { params: { limit: 10 } })
    sessions.value = data?.items ?? []
  } finally {
    loadingList.value = false
  }
}

async function ask() {
  if (!question.value.trim()) return
  loading.value = true
  streamText.value = ''
  try {
    // 1) 新建对话或发送消息，后端返回 cid
    const { data } = await http.post('/chat', { text: question.value })
    const cid = data?.cid
    if (!cid) throw new Error('后端未返回会话ID')

    // 2) 开始 SSE 流
    if (stopSSE) {
      stopSSE()
      stopSSE = null
    }
    const controller = useSSE(
      `/ai/api/chat/stream?cid=${encodeURIComponent(cid)}`,
      {
        onMessage: (payload) => {
          if (typeof payload === 'string') {
            streamText.value += payload
          } else if (payload && typeof payload === 'object' && 'text' in payload) {
            streamText.value += String((payload as Record<string, unknown>).text ?? '')
          }
        },
      },
      { withCredentials: true },
    )
    stopSSE = controller.stop
    // 重载会话列表
    loadSessions()
  } finally {
    loading.value = false
  }
}

function goFull() {
  router.push('/full')
}

onMounted(loadSessions)

onBeforeUnmount(() => {
  if (stopSSE) {
    stopSSE()
    stopSSE = null
  }
})
</script>
