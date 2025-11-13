<template>
  <section class="input-bar" :class="{ 'is-disabled': disabled }">
    <div class="input-bar__textarea">
      <el-input
        v-model="innerValue"
        type="textarea"
        :autosize="{ minRows: 4, maxRows: 10 }"
        :placeholder="placeholder"
        :disabled="disabled"
        @keydown="handleKeydown"
      />
    </div>
    <div class="input-bar__footer">
      <div class="input-bar__left">
        <el-button
          text
          size="small"
          class="input-bar__action"
          :disabled="disabled"
          @click="emit('pick-attachment')"
        >
          <el-icon><Paperclip /></el-icon>
          <span>添加附件</span>
        </el-button>
        <el-button
          text
          size="small"
          class="input-bar__action"
          :disabled="disabled"
          @click="emit('toggle-language')"
        >
          <el-icon><SwitchButton /></el-icon>
          <span>语言</span>
        </el-button>
        <el-button
          text
          size="small"
          class="input-bar__action"
          :disabled="disabled"
          @click="emit('start-voice')"
        >
          <el-icon><Microphone /></el-icon>
          <span>语音输入</span>
        </el-button>
      </div>
      <div class="input-bar__right">
        <label class="input-bar__thinking" :class="{ 'is-disabled': disabled }">
          <el-switch
            v-model="thinkingValue"
            size="small"
            :disabled="disabled"
            @change="handleThinkingChange"
          />
          <span class="input-bar__thinking-label">深度思考</span>
        </label>
        <span class="input-bar__counter">{{ charCount }} 字</span>
        <el-button text size="small" class="input-bar__action" :disabled="disabled" @click="clear">
          <el-icon><Delete /></el-icon>
        </el-button>
        <el-button
          v-if="showStopButton"
          type="danger"
          text
          :loading="stoppingState"
          @click="emit('stop')"
        >
          停止生成
        </el-button>
        <el-button v-else type="primary" :disabled="disabled || !canSubmit" @click="handleSubmit">
          {{ submitLabel }}
        </el-button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { Delete, Microphone, Paperclip, SwitchButton } from '@element-plus/icons-vue'
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  modelValue: string
  disabled?: boolean
  placeholder?: string
  submitLabel?: string
  thinkingEnabled?: boolean
  streaming?: boolean
  stopping?: boolean
  canStop?: boolean
}>()

const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
  (event: 'submit', value: string): void
  (event: 'pick-attachment'): void
  (event: 'toggle-language'): void
  (event: 'start-voice'): void
  (event: 'clear'): void
  (event: 'update:thinkingEnabled', value: boolean): void
  (event: 'stop'): void
}>()

const innerValue = ref(props.modelValue)
const thinkingValue = ref(props.thinkingEnabled ?? true)

watch(
  () => props.modelValue,
  (value) => {
    if (value !== innerValue.value) {
      innerValue.value = value
    }
  },
)

watch(
  () => props.thinkingEnabled,
  (value) => {
    if (typeof value === 'boolean' && value !== thinkingValue.value) {
      thinkingValue.value = value
    }
  },
)

const charCount = computed(() => innerValue.value.length)

const canSubmit = computed(() => Boolean(innerValue.value.trim()))

const submitLabel = computed(() => props.submitLabel ?? '发送')

const streamingState = computed(() => props.streaming ?? false)
const canStopState = computed(() => (props.canStop ?? true))
const showStopButton = computed(() => streamingState.value && canStopState.value)
const stoppingState = computed(() => props.stopping ?? false)

const handleSubmit = () => {
  if (props.disabled || !canSubmit.value) return
  const value = innerValue.value.trim()
  emit('submit', value)
  emit('update:modelValue', '')
  innerValue.value = ''
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    handleSubmit()
  }
}

const clear = () => {
  innerValue.value = ''
  emit('update:modelValue', '')
  emit('clear')
}

const handleThinkingChange = (value: boolean) => {
  thinkingValue.value = value
  emit('update:thinkingEnabled', value)
}
</script>

<style scoped>
.input-bar {
  margin-top: 16px;
  padding: 16px;
  border-radius: 16px;
  background: var(--ai-surface);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.input-bar.is-disabled {
  opacity: 0.7;
}

.input-bar__textarea :deep(.el-textarea__inner) {
  font-size: 14px;
  line-height: 1.6;
  border-radius: 12px;
  border-color: var(--ai-border-muted);
  padding: 12px 14px;
}

.input-bar__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.input-bar__left,
.input-bar__right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.input-bar__thinking {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--ai-text-tertiary);
  margin-right: 30px;
}

.input-bar__thinking.is-disabled {
  opacity: 0.7;
}

.input-bar__thinking-label {
  line-height: 1;
}

.input-bar__action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ai-text-secondary);
}

.input-bar__counter {
  font-size: 12px;
  color: var(--ai-text-tertiary);
  margin-right: 8px;
}

@media (max-width: 1023px) {
  .input-bar {
    border-radius: 0;
    box-shadow: none;
    margin-top: 12px;
  }
}
</style>
