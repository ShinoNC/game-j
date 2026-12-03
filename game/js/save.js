// save.js — versioned localStorage save (Data-module swap point for CrazyGames).
import {VERSION} from './state.js';
const KEY='leviathans-wake-save-v'+VERSION;
export function saveGame(s){
  try{ const {feed,...rest}=s; localStorage.setItem(KEY, JSON.stringify({...rest, feed:feed.slice(0,4), _savedAt:Date.now()})); return true; }catch(e){ return false; }
}
export function loadGame(){
  try{ const raw=localStorage.getItem(KEY); if(!raw) return null;
    const s=JSON.parse(raw); if(s.version!==VERSION) return null; return s;
  }catch(e){ return null; }
}
export function hasSave(){ try{ return !!localStorage.getItem(KEY); }catch(e){ return false; } }
export function clearSave(){ try{ localStorage.removeItem(KEY); }catch(e){} }
