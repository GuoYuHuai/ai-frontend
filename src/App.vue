<template>
  <el-container style="height:100vh">
    <el-header height="56px">
      <strong>企业 AI 工具</strong>
      <span style="margin-left:12px;color:#888">/ai</span>
    </el-header>
    <el-main>
      <router-view />
    </el-main>
  </el-container>
</template>

<script setup lang="ts"></script>
<style>
html,body,#app { height: 100%; margin: 0; }
</style>
