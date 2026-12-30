<template>
  <section class="producer-settings" aria-labelledby="producer-settings-title" data-archive-scroll-container>
    <div class="settings-body">
      <header class="settings-head">
        <button type="button" class="settings-back" aria-label="返回来源页" @click="emit('cancel')"><ArrowLeft :size="20" /></button>
        <h1 id="producer-settings-title" ref="heading" tabindex="-1" @click="onTitleTap">制作人设置</h1>
      </header>
      <p v-if="notice || status" role="status" class="settings-notice">{{ status || notice }}</p>

      <section class="settings-group" aria-labelledby="settings-producer">
        <h2 id="settings-producer">制作人</h2>
        <div class="settings-row settings-favorite">
          <ArchiveIdolAvatar v-if="favorite" :idol-code="favorite.id" :size="48" :accent-color="favorite.color" decorative />
          <span v-else class="settings-favorite-empty" aria-hidden="true"><UserRound :size="24" /></span>
          <span class="settings-row-copy"><strong>{{ favorite ? displayName(favorite) : '尚未设置担当' }}</strong><small>{{ favorite?.unitName ? `我的担当 · ${favorite.unitName}` : '资料馆首页会围绕担当展开；临时浏览其他偶像不会改变它。' }}</small></span>
          <button type="button" class="settings-button" @click="favoriteOpen=true">{{ favorite ? '更换担当' : '选择担当' }}</button>
        </div>
        <label class="settings-row"><span class="settings-row-copy"><span>跟随担当配色</span><small>{{ favorite ? '选中、播放与进度改用担当色。' : '设置担当后可用。' }}</small></span><GsSwitch aria-label="跟随担当配色" :model-value="preferences.stageLight === 'idol'" :disabled="!favorite" @update:model-value="emit('save-startup',{stageLight:$event ? 'idol' : 'mint'})" /></label>
        <div class="settings-row settings-name"><ProducerNameSetting /></div>
      </section>

      <section class="settings-group" aria-labelledby="settings-startup">
        <h2 id="settings-startup">启动与显示</h2>
        <div class="settings-row"><span>默认启动页面</span><GsSegmented aria-label="默认启动页面" :model-value="preferences.startupPage === 'unset' ? null : preferences.startupPage" :options="STARTUP_PAGE_OPTIONS" @update:model-value="emit('save-startup',{startupPage:$event,onboardingComplete:true})" /></div>
        <div class="settings-row"><span>事务所展示方式</span><GsSegmented aria-label="事务所展示方式" :model-value="preferences.homeMode" :options="HOME_MODE_OPTIONS" @update:model-value="emit('save-startup',{homeMode:$event})" /></div>
        <div class="settings-row">
          <span>事务所默认偶像</span>
          <button type="button" class="settings-picker-trigger" aria-haspopup="dialog" :aria-expanded="startupIdolOpen" @click="startupIdolOpen = true">
            <ArchiveIdolAvatar v-if="startupIdolObj" :idol-code="startupIdolObj.id" :size="24" :accent-color="startupIdolObj.color" :ring-width="0" :gap="0" decorative />
            <span class="settings-picker-label">{{ startupIdolObj ? displayName(startupIdolObj) : '打开时选择' }}</span>
            <ChevronRight :size="16" aria-hidden="true" />
          </button>
        </div>
        <div class="settings-row"><span>资料馆默认视角</span><GsSegmented aria-label="资料馆默认视角" :model-value="preferences.portalDefaultScope || 'favorite'" :options="PORTAL_SCOPE_OPTIONS" @update:model-value="emit('save-startup',{portalDefaultScope:$event})" /></div>
        <div class="settings-row"><span>资料语言</span><GsSegmented aria-label="资料语言" :model-value="uiLocale" :options="UI_LOCALE_OPTIONS" @update:model-value="saveArchiveLocale($event)" /></div>
        <div class="settings-row"><span>剧情正文</span><GsSegmented aria-label="剧情正文" :model-value="player.story_content_mode" :options="STORY_CONTENT_OPTIONS" @update:model-value="savePlayer({story_content_mode:$event})" /></div>
        <p class="settings-note">首页人物与担当分开保存。资料语言只影响界面与资料，剧情正文单独设置。</p>
      </section>

      <section class="settings-group" aria-labelledby="settings-sound">
        <h2 id="settings-sound">声音</h2>
        <label class="settings-row"><span>事务所自动语音</span><GsSwitch aria-label="事务所自动语音" :model-value="home.autoVoice" @update:model-value="home=saveArchiveHomePreferences({...home,autoVoice:$event})" /></label>
        <label class="settings-row"><span>主音量</span><span class="volume-control"><input type="range" aria-label="主音量" min="0" max="1" step="0.01" :value="player.volumes.master" @input="savePlayer({volumes:{master:Number($event.target.value)}})" /><output>{{ Math.round(player.volumes.master*100) }}%</output></span></label>
        <label class="settings-row"><span>剧情 BGM</span><span class="volume-control"><input type="range" aria-label="剧情 BGM 音量" min="0" max="1" step="0.01" :value="player.volumes.bgm" @input="savePlayer({volumes:{bgm:Number($event.target.value)}})" /><output>{{ Math.round(player.volumes.bgm*100) }}%</output></span></label>
        <label class="settings-row"><span>语音</span><span class="volume-control"><input type="range" aria-label="语音音量" min="0" max="1" step="0.01" :value="player.volumes.voice" @input="savePlayer({volumes:{voice:Number($event.target.value)}})" /><output>{{ Math.round(player.volumes.voice*100) }}%</output></span></label>
        <p class="settings-note">主音量用于剧情、事务所语音和歌曲单曲／谱面试听；事务所自动语音仍需浏览器允许播放。</p>
      </section>

      <section class="settings-group" aria-labelledby="settings-backup">
        <h2 id="settings-backup">本地备份</h2>
        <p class="settings-note">设置只保存在当前浏览器。配置文件包含姓名、担当、启动与显示、事务所和声音偏好，换设备后可导入恢复；不包含游戏资源、阅读进度或收藏。</p>
        <div class="settings-actions">
          <button type="button" class="settings-button" @click="download"><Download :size="16" />导出配置</button>
          <label class="settings-button import-control"><Upload :size="16" />导入配置<input type="file" accept=".json,application/json" aria-label="导入配置文件" @change="readImport" /></label>
          <button class="settings-button settings-reset" type="button" @click="resetOpen=true">重置本站偏好</button>
        </div>
      </section>

      <section v-if="devSettingVisible" class="settings-group" aria-labelledby="settings-developer">
        <h2 id="settings-developer">开发者</h2>
        <label class="settings-row">
          <span class="settings-row-copy">
            <span>开发者模式</span>
            <small>开启后显示资源审计、Spine 实验室与技术诊断参数；关闭后只保留制作人阅读视图。</small>
          </span>
          <GsSwitch aria-label="开发者模式" :model-value="devMode" @update:model-value="toggleDevMode" />
        </label>
      </section>
    </div>
    <ArchiveTerminalDialog :open="favoriteOpen" title="选择担当" title-id="settings-favorite-title" @close="favoriteOpen=false"><ArchiveIdolPickerPanel :idols="preferredIdols" :idol-name="idolName" :idol-search="idolSearch" :model-value="preferences.preferredIdol || ''" @update:model-value="emit('save-preferred',$event);favoriteOpen=false" /><button type="button" class="settings-text-button" @click="emit('save-preferred','');favoriteOpen=false">暂不设置担当</button></ArchiveTerminalDialog>
    <ArchiveTerminalDialog :open="startupIdolOpen" title="选择事务所默认偶像" title-id="settings-startup-idol-title" @close="startupIdolOpen=false"><ArchiveIdolPickerPanel :idols="idols" :idol-name="idolName" :idol-search="idolSearch" :model-value="preferences.startupIdol || ''" @update:model-value="emit('save-startup',{startupIdol:$event || null});startupIdolOpen=false" /><button type="button" class="settings-text-button" @click="emit('save-startup',{startupIdol:null});startupIdolOpen=false">改为打开时选择</button></ArchiveTerminalDialog>
    <ArchiveTerminalDialog :open="Boolean(pendingImport)" title="恢复配置" title-id="settings-import-title" @close="pendingImport=null"><p>将恢复姓名、担当、启动、事务所、语言与声音偏好，替换当前对应设置。</p><p>制作人：{{ pendingImport?.player.producer_name || '未设置' }} · 担当：{{ displayName(preferredIdols.find(row=>row.id===pendingImport?.startup.preferredIdol)) || '未设置' }}</p><div class="settings-dialog-actions"><button type="button" class="settings-button" @click="pendingImport=null">取消</button><button class="settings-button settings-primary" type="button" @click="restore(pendingImport)">确认恢复</button></div></ArchiveTerminalDialog>
    <ArchiveTerminalDialog :open="resetOpen" title="重置本站偏好" title-id="settings-reset-title" @close="resetOpen=false"><p>姓名、担当、启动、语言、声音和事务所偏好将恢复默认。阅读进度、收藏和缓存不受影响。</p><div class="settings-dialog-actions"><button type="button" class="settings-button" @click="resetOpen=false">取消</button><button class="settings-button settings-primary" type="button" @click="restore(defaultArchiveSettings())">确认重置偏好</button></div></ArchiveTerminalDialog>
  </section>
</template>
<script setup>
import {computed,onBeforeUnmount,onMounted,ref} from 'vue'
import {ArrowLeft,ChevronRight,Download,Upload,UserRound} from '@lucide/vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import GsSegmented from '../gs/GsSegmented.vue'
import GsSwitch from '../gs/GsSwitch.vue'
import ProducerNameSetting from './ProducerNameSetting.vue'
import ArchiveTerminalDialog from './terminal/ArchiveTerminalDialog.vue'
import ArchiveIdolPickerPanel from './terminal/ArchiveIdolPickerPanel.vue'
import {producerName,saveArchiveLocale,uiLocale,setStoryLanguagePreferences} from '../../utils/LanguageStore.js'
import {loadArchiveHomePreferences,saveArchiveHomePreferences} from '../../data/archiveHomePreferences.js'
import {PlayerPreferencesRepository} from '../../core/story-runtime/PlayerPreferencesRepository.js'
import {applyArchiveSettings,defaultArchiveSettings,exportArchiveSettings,validateArchiveSettingsBackup} from '../../data/archiveSettingsBackup.js'
import {setDeveloperMode,unlockDeveloperMode,useDeveloperMode,useDeveloperSettingVisible} from '../../core/maintainerMode.js'
const props=defineProps({preferences:{type:Object,required:true},idols:{type:Array,default:()=>[]},preferredIdols:{type:Array,default:()=>[]},idolName:{type:Function,default:()=>''},idolSearch:{type:Function,default:()=>''},notice:String})
const emit=defineEmits(['cancel','save-startup','save-preferred','settings-applied'])
const STARTUP_PAGE_OPTIONS = [{ value: 'home', label: '事务所' }, { value: 'portal', label: '资料馆' }]
const HOME_MODE_OPTIONS = [{ value: 'spine', label: '立绘' }, { value: 'card', label: '卡面' }]
const PORTAL_SCOPE_OPTIONS = [{ value: 'favorite', label: '我的担当' }, { value: 'all', label: '全站大厅' }]
const UI_LOCALE_OPTIONS = [{ value: 'zh-CN', label: '中文' }, { value: 'ja-JP', label: '日本語', lang: 'ja' }]
const STORY_CONTENT_OPTIONS = [{ value: 'original', label: '原文' }, { value: 'translation', label: '译文' }, { value: 'bilingual', label: '双语' }]
const heading=ref(null),favoriteOpen=ref(false),startupIdolOpen=ref(false),resetOpen=ref(false),pendingImport=ref(null),status=ref(''),home=ref(loadArchiveHomePreferences()),repository=new PlayerPreferencesRepository(),player=ref(repository.load())
const devMode=useDeveloperMode(),devSettingVisible=useDeveloperSettingVisible()
let titleTapCount=0,titleTapTimer=0
function onTitleTap(){clearTimeout(titleTapTimer);titleTapCount+=1;if(titleTapCount>=5){titleTapCount=0;unlockDeveloperMode();status.value='已解锁开发者模式开关。';return}titleTapTimer=setTimeout(()=>{titleTapCount=0},1500)}
function toggleDevMode(next){setDeveloperMode(next);status.value=next?'已开启开发者模式。':'已关闭开发者模式。'}
onBeforeUnmount(()=>clearTimeout(titleTapTimer))
const favorite=computed(()=>props.preferredIdols.find(row=>row.id===props.preferences.preferredIdol))
const startupIdolObj=computed(()=>props.idols.find(row=>row.id===props.preferences.startupIdol)||null)
const displayName=idol=>idol?(props.idolName(idol.id)||idol.name):''
function savePlayer(patch){player.value=repository.update(patch);setStoryLanguagePreferences(player.value)}
function download(){try{const url=URL.createObjectURL(new Blob([JSON.stringify(exportArchiveSettings(),null,2)],{type:'application/json'}));const anchor=document.createElement('a');anchor.href=url;anchor.download='sidem-producer-settings.json';document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status.value='已请求下载配置文件。'}catch{status.value='无法导出配置，请检查浏览器存储权限。'}}
async function readImport(event){const file=event.target.files?.[0];event.target.value='';if(!file)return;try{if(file.size>65536)throw Error('配置文件不能超过 64 KiB。');pendingImport.value=validateArchiveSettingsBackup(JSON.parse(await file.text()),props.preferredIdols.map(row=>row.id));status.value=''}catch(error){status.value=error.message||'无法读取配置文件。'}}
function restore(settings){try{applyArchiveSettings(settings);player.value=repository.load();home.value=loadArchiveHomePreferences();setStoryLanguagePreferences(player.value);emit('settings-applied');pendingImport.value=null;resetOpen.value=false;status.value='设置已保存到此浏览器。'}catch(error){status.value=error.message;pendingImport.value=null;resetOpen.value=false}}
onMounted(()=>heading.value?.focus({preventScroll:true}))
</script>
<style scoped>
/* Producer settings: an ordinary archive page. Group headings, then hairline rows of label and control. */
.producer-settings { height: 100%; overflow-y: auto; background: var(--gs-paper); color: var(--gs-ink); font-family: var(--gs-font-body); font-size: var(--gs-text-body); container: producer-settings / inline-size; }
.settings-body { max-width: 760px; margin: 0 auto; padding: var(--gs-space-8) var(--gs-space-7) var(--gs-space-section); box-sizing: border-box; }
.settings-head { display: flex; align-items: center; gap: var(--gs-space-3); }
.settings-head h1 { margin: 0; font-size: var(--gs-text-title); font-weight: var(--gs-weight-bold); outline: none; }
.settings-back { display: grid; place-items: center; width: var(--gs-control-touch); height: var(--gs-control-touch); margin-left: calc(-1 * var(--gs-space-3)); padding: 0; border: 0; border-radius: var(--gs-radius-control); background: none; color: var(--gs-ink-2); cursor: pointer; }
.settings-notice { margin: var(--gs-space-5) 0 0; padding-left: var(--gs-space-4); border-left: 2px solid var(--gs-mint); color: var(--gs-ink-2); font-size: var(--gs-text-ui); }
.settings-group { margin-top: var(--gs-space-9); }
.settings-group h2 { margin: 0; padding-bottom: var(--gs-space-3); border-bottom: 1px solid var(--gs-rule); font-size: var(--gs-text-section); font-weight: var(--gs-weight-semibold); }
.settings-row { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 320px); align-items: center; gap: var(--gs-space-5); min-height: 56px; padding: var(--gs-space-3) 0; border-bottom: 1px solid var(--gs-line); }
.settings-row :deep(.gs-segmented) { justify-self: end; }
.settings-picker-trigger { justify-self: end; display: inline-flex; align-items: center; gap: var(--gs-space-2); max-width: 100%; min-width: 0; min-height: var(--gs-control-normal); padding: 0 var(--gs-space-4); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: var(--gs-surface); color: var(--gs-ink); font: inherit; font-size: var(--gs-text-ui); cursor: pointer; }
.settings-picker-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.settings-picker-trigger > svg { flex: none; margin-left: auto; color: var(--gs-ink-3); }
@media (hover: hover) { .settings-picker-trigger:hover { background: var(--gs-hover); } }
.settings-row .gs-switch { justify-self: end; }
.settings-row input[type=range] { flex: 1; min-width: 0; accent-color: var(--gs-mint-ink); }
.volume-control { display: flex; align-items: center; gap: var(--gs-space-3); }
.volume-control output { min-width: 40px; color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-size: var(--gs-text-ui); font-variant-numeric: tabular-nums; text-align: right; }
.settings-favorite { grid-template-columns: auto minmax(0, 1fr) auto; }
.settings-favorite-empty { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; background: var(--gs-line); color: var(--gs-ink-3); }
.settings-row-copy { display: flex; flex-direction: column; gap: var(--gs-space-1); min-width: 0; }
.settings-row-copy strong { font-size: var(--gs-text-subtitle); font-weight: var(--gs-weight-semibold); overflow-wrap: anywhere; }
.settings-row-copy small, .settings-note { color: var(--gs-ink-3); font-size: var(--gs-text-meta); line-height: 1.7; }
.settings-note { margin: var(--gs-space-3) 0 0; }
.settings-name { display: block; padding-block: var(--gs-space-4); }
.settings-name :deep(.producer-setting) { padding: 0; border: 0; background: none; color: var(--gs-ink); }
.settings-name :deep(input) { min-height: var(--gs-control-touch); border-color: var(--gs-line); border-radius: var(--gs-radius-field); font-size: var(--gs-text-subtitle); }
.settings-name :deep(.producer-preview) { padding: var(--gs-space-2) 0 var(--gs-space-2) var(--gs-space-4); border-left: 2px solid var(--gs-mint); border-radius: 0; background: none; }
.settings-actions { display: flex; flex-wrap: wrap; gap: var(--gs-space-3); margin-top: var(--gs-space-4); }
.settings-button { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: var(--gs-control-normal); padding: 0 var(--gs-space-5); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink-2); font: inherit; font-size: var(--gs-text-ui); cursor: pointer; white-space: nowrap; }
.settings-primary { border-color: var(--gs-btn-primary-border); background: var(--gs-btn-primary-bg); color: var(--gs-btn-primary-ink); box-shadow: var(--gs-btn-primary-shadow); font-weight: var(--gs-weight-semibold); }
@media (hover: hover) { .settings-primary:not(:disabled):hover { background: var(--gs-btn-primary-hover-bg); } }
.settings-reset { margin-left: auto; border-color: transparent; background: none; color: var(--gs-critical); }
.import-control input { position: absolute; inset: 0; width: 100%; opacity: 0; cursor: pointer; }
.settings-text-button { min-height: var(--gs-control-touch); margin-top: var(--gs-space-4); padding: 0; border: 0; background: none; color: var(--gs-mint-ink); font: inherit; cursor: pointer; }
.settings-dialog-actions { display: flex; justify-content: flex-end; gap: var(--gs-space-3); margin-top: var(--gs-space-5); }
.producer-settings :is(button, input):focus-visible, .import-control:focus-within { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
@media (max-width: 760px) {
  .settings-head { display: none; }
}
@container producer-settings (max-width: 560px) {
  .settings-body { padding: var(--gs-space-5) var(--gs-space-5) var(--gs-space-8); }
  .settings-head h1 { font-size: var(--gs-text-section); }
  .settings-group { margin-top: var(--gs-space-8); }
  .settings-row { grid-template-columns: minmax(0, 1fr); gap: var(--gs-space-2); }
  .settings-row:has(> .gs-switch) { grid-template-columns: minmax(0, 1fr) auto; }
  .settings-row :deep(.gs-segmented) { justify-self: stretch; width: 100%; }
  .settings-picker-trigger { justify-self: stretch; justify-content: space-between; width: 100%; min-height: var(--gs-control-touch); }
  .settings-favorite { grid-template-columns: auto minmax(0, 1fr); }
  .settings-favorite .settings-button { grid-column: 1 / -1; }
  .settings-button { min-height: var(--gs-control-touch); }
  .settings-reset { margin-left: 0; }
}
</style>
