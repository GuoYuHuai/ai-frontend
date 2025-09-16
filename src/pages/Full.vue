<template>
  <el-tabs v-model="tab">
    <el-tab-pane label="聊天" name="chat">
      <div>这里放更完整的聊天界面（历史、工具、知识库命中等）</div>
    </el-tab-pane>
    <el-tab-pane label="文档解析" name="doc">
      <div>这里放文件上传、解析进度（SSE）、结果预览</div>
    </el-tab-pane>
    <el-tab-pane label="语音/会议纪要" name="asr">
      <div>这里放 WebSocket 实时语音（后续补组件）</div>
    </el-tab-pane>
    <el-tab-pane label="影像识别" name="vision">
      <div>这里放图片/视频识别的表单与结果</div>
    </el-tab-pane>
  </el-tabs>
</template>

<script setup lang="ts">
import { ref } from 'vue'
const tab = ref('chat')
</script>
