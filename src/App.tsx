import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { StatusBar } from '@capacitor/status-bar';
import { DEFAULT_SETTINGS, SHOPS } from './data/gameData';
import { audioEngine } from './engine/audio';
import { createInitialSave, GameEngine } from './engine/GameEngine';
import {
  clearLocalSave,
  loadLocalSave,
  loadSettings,
  saveSettings,
  writeLocalSave,
} from './engine/saveSystem';
import { CharacterSelectModal } from './components/CharacterSelectModal';
import { GameHUD } from './components/GameHUD';
import { IntroVideoOverlay } from './components/IntroVideoOverlay';
import { MainMenu } from './components/MainMenu';
import { MultiplayerModal } from './components/MultiplayerModal';
import { PauseModal } from './components/PauseModal';
import { SettingsModal } from './components/SettingsModal';
import {
  DialogueOverlay,
  GarageModal,
  MissionModal,
  ShopModal,
  WardrobeModal,
} from './components/ShopAndActivityModals';
import { SmartphoneModal } from './components/SmartphoneModal';
import { SocialModeModal } from './components/SocialModeModal';
import { WorldMapModal } from './components/WorldMapModal';
import {
  AccountProfile,
  loadCloudProgress,
  saveCloudProgress,
  subscribeAuth,
  syncPublicProfile,
  testFirestoreConnection,
} from './services/firebase';
import { multiplayerClient } from './services/multiplayerClient';
import { socialClient, SocialStoreSnapshot } from './services/socialClient';
import {
  CharacterId,
  GameHUDState,
  GameSettings,
  InteractiveObject,
  PlayerAppearance,
  PreviewCameraZoom,
  SaveSlotData,
  ShopItem,
  WeatherType,
} from './types/game';
import { ChatMessage, EmoteId, PlayerAnimState, RemotePlayerState } from './types/multiplayer';

type ActiveModal =
  | null
  | { type: 'pause' }
  | { type: 'map' }
  | { type: 'settings' }
  | { type: 'multiplayer' }
  | { type: 'social' }
  | { type: 'phone' }
  | { type: 'characters' }
  | { type: 'missions' }
  | { type: 'garage' }
  | { type: 'wardrobe' }
  | { type: 'shop'; shopId: string }
  | { type: 'dialogue'; title: string; body: string; isAtm?: boolean };

interface ToastItem {
  id: number;
  text: string;
}

type PendingLaunchMode = null | 'offline_continue' | 'offline_new' | 'online_joined';

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const cashDeltaTimerRef = useRef<number | null>(null);

  const [pendingLaunch, setPendingLaunch] = useState<PendingLaunchMode>(null);
  const [pendingOnlineToast, setPendingOnlineToast] = useState<string | null>(null);
  const [initialSaveState, setInitialSaveState] = useState<SaveSlotData | null>(() => loadLocalSave());
  const [screen, setScreen] = useState<'menu' | 'playing'>('menu');
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings() || DEFAULT_SETTINGS);
  const [hud, setHud] = useState<GameHUDState | null>(null);
  const [cashDelta, setCashDelta] = useState<{ amount: number; key: number } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [previewChar, setPreviewChar] = useState<CharacterId>(
    () => (loadLocalSave()?.activeCharacter === 'lucia' ? 'lucia' : 'jason')
  );
  const [previewAnim, setPreviewAnim] = useState<PlayerAnimState | 'speak'>('idle');
  const [previewZoom, setPreviewZoom] = useState<PreviewCameraZoom>('full');

  // Firebase Auth & Cloud Profile
  const [profile, setProfile] = useState<AccountProfile | null>(null);

  // Social & Smartphone Store
  const [social, setSocial] = useState<SocialStoreSnapshot>(() => socialClient.getSnapshot());

  // Multiplayer Room State
  const [isMultiplayer, setIsMultiplayer] = useState(false);
  const [serverId, setServerId] = useState<string | null>(null);
  const [serverName, setServerName] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState<string | undefined>(undefined);
  const [pingMs, setPingMs] = useState(24);
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const pushToast = useCallback((text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const activeModalRef = useRef<ActiveModal>(activeModal);
  const screenRef = useRef<'menu' | 'playing'>(screen);
  const lastBackPressRef = useRef<number>(0);

  useEffect(() => {
    activeModalRef.current = activeModal;
  }, [activeModal]);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  // Capacitor Native Android Lifecycle: Fullscreen StatusBar & Back Button Protection
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    StatusBar.setBackgroundColor({ color: '#0b0f17' }).catch(() => {});
    StatusBar.hide().catch(() => {});

    const backListenerPromise = CapacitorApp.addListener('backButton', () => {
      if (activeModalRef.current !== null) {
        setActiveModal(null);
        return;
      }
      if (screenRef.current === 'playing') {
        setActiveModal({ type: 'pause' });
        return;
      }
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        CapacitorApp.exitApp().catch(() => {});
      } else {
        lastBackPressRef.current = now;
        pushToast('Press back again to exit Meridian: Open Horizon');
      }
    });

    return () => {
      backListenerPromise.then((h) => h.remove()).catch(() => {});
    };
  }, [pushToast]);

  // Real-time Social, DM & WebRTC Call Client
  useEffect(() => {
    socialClient.connect();
    return socialClient.subscribe(setSocial);
  }, []);

  // Sync Citizen Identity with Firebase Profile & Active Server
  useEffect(() => {
    if (profile) {
      socialClient.setIdentity(profile.displayName, profile.friendCode, {
        id: serverId,
        name: serverName,
      });
    } else {
      socialClient.setIdentity(social.displayName, undefined, {
        id: serverId,
        name: serverName,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, serverId, serverName]);

  // Startup Firestore check & Auth subscription
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
    const unsub = subscribeAuth(async (user) => {
      if (user) {
        try {
          const synced = await syncPublicProfile(user);
          setProfile(synced);
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
    });
    return unsub;
  }, []);

  // Initialize 3D Engine once (quietly behind intro so Menu transition is instant)
  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const bootSave = loadLocalSave() || createInitialSave();
    const bootSettings = loadSettings();

    const engine = new GameEngine(container, bootSave, bootSettings, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onMoneyDelta: (delta) => {
        setCashDelta({ amount: delta, key: Date.now() + Math.random() });
        if (cashDeltaTimerRef.current !== null) {
          window.clearTimeout(cashDeltaTimerRef.current);
        }
        cashDeltaTimerRef.current = window.setTimeout(() => {
          setCashDelta(null);
          cashDeltaTimerRef.current = null;
        }, 2200);
      },
      onInteractObject: (obj: InteractiveObject) => {
        if (obj.type === 'shop' && obj.payload?.shopId) {
          const sId = String(obj.payload.shopId);
          if (SHOPS[sId]?.clothingStoreType) {
            setPreviewZoom('outfit');
          }
          setActiveModal({ type: 'shop', shopId: sId });
        } else if (obj.type === 'wardrobe') {
          setPreviewZoom('outfit');
          setActiveModal({ type: 'wardrobe' });
        } else if (obj.type === 'atm') {
          setActiveModal({
            type: 'dialogue',
            title: 'Meridian National Bank ATM',
            body: 'Access your Meridian City checking balance or claim your daily citizen stipend.',
            isAtm: true,
          });
        } else if (obj.type === 'npc') {
          setActiveModal({
            type: 'dialogue',
            title: String(obj.payload?.npcName || obj.label),
            body: String(obj.payload?.dialogue || 'Beautiful day in Meridian City!'),
          });
        } else if (obj.type === 'garage_bay') {
          setActiveModal({ type: 'garage' });
        }
      },
      onToast: pushToast,
      onPauseRequest: () => setActiveModal((m) => (m ? null : { type: 'pause' })),
      onMapRequest: () => setActiveModal((m) => (m?.type === 'map' ? null : { type: 'map' })),
      onMissionComplete: (m) => {
        pushToast(`Mission Completed: ${m.title} (+$${m.rewardCash.toLocaleString()})`);
        if (engineRef.current) {
          writeLocalSave(engineRef.current.getSaveSnapshot());
        }
      },
    });

    engineRef.current = engine;
    engine.setFlyoverMode(true);

    return () => {
      if (cashDeltaTimerRef.current !== null) {
        window.clearTimeout(cashDeltaTimerRef.current);
      }
      engine.dispose();
      engineRef.current = null;
    };
  }, [pushToast]);

  // Keep engine flyover, pause, 3D preview stage, zoom, and speaking animation synchronized with UI state
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const isClothingStoreOpen =
      activeModal?.type === 'shop' && Boolean(SHOPS[activeModal.shopId]?.clothingStoreType);
    const isStudioOpen =
      activeModal?.type === 'characters' ||
      activeModal?.type === 'wardrobe' ||
      isClothingStoreOpen;

    engine.setFlyoverMode(screen === 'menu' && !isStudioOpen);
    engine.setPaused(screen === 'playing' && activeModal !== null);
    engine.setSpeaking(activeModal?.type === 'dialogue');

    if (activeModal?.type === 'characters') {
      engine.setCharacterPreview(previewChar, previewAnim);
      engine.setPreviewZoom(previewZoom);
    } else if (activeModal?.type === 'wardrobe' || isClothingStoreOpen) {
      const currentChar = hud?.activeCharacter || engine.getSaveState().activeCharacter || 'jason';
      engine.setCharacterPreview(currentChar, 'idle');
      engine.setPreviewZoom(previewZoom);
    } else {
      engine.setCharacterPreview(null);
    }
  }, [screen, activeModal, previewChar, previewAnim, previewZoom, hud?.activeCharacter]);

  // Multiplayer client listeners
  useEffect(() => {
    multiplayerClient.setListeners({
      onStatusChange: (status, detail) => {
        if (status === 'connected') {
          setIsMultiplayer(true);
        } else if (status === 'disconnected') {
          setIsMultiplayer(false);
          setServerId(null);
          setServerName(null);
          setInviteCode(undefined);
          setRemotePlayers([]);
          setChatMessages([]);
          engineRef.current?.clearMultiplayerEntities();
        } else if (status === 'error' && detail) {
          pushToast(detail);
        }
      },
      onRoomJoined: (room, selfId, players, vehicles, chat) => {
        setIsMultiplayer(true);
        setServerId(room.serverId);
        setServerName(room.serverName);
        setInviteCode(room.inviteCode);
        setRemotePlayers(players.filter((p) => p.id !== selfId));
        setChatMessages(chat);
        engineRef.current?.syncMultiplayerRoom(
          players,
          vehicles,
          selfId,
          room.timeOfDay,
          room.weather
        );
        setActiveModal(null);
        setPendingOnlineToast(`Joined ${room.serverName} (${room.region})`);
        setPendingLaunch('online_joined');
      },
      onPlayerJoined: (player) => {
        setRemotePlayers((prev) => [...prev.filter((p) => p.id !== player.id), player]);
        engineRef.current?.upsertRemotePlayer(player);
      },
      onPlayerUpdated: (player) => {
        setRemotePlayers((prev) => [...prev.filter((p) => p.id !== player.id), player]);
        engineRef.current?.upsertRemotePlayer(player);
      },
      onPlayerLeft: (playerId) => {
        setRemotePlayers((prev) => prev.filter((p) => p.id !== playerId));
        engineRef.current?.removeRemotePlayer(playerId);
      },
      onVehicleUpdated: (vehicle) => {
        engineRef.current?.upsertSharedVehicle(vehicle);
      },
      onChatMessage: (msg) => {
        setChatMessages((prev) => [...prev.slice(-40), msg]);
      },
      onEmote: (playerId, emote) => {
        engineRef.current?.triggerRemoteEmote(playerId, emote);
      },
      onPingUpdate: (ms) => setPingMs(ms),
      onError: (msg) => pushToast(msg),
    });

    return () => {
      multiplayerClient.disconnect();
    };
  }, [pushToast]);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.applySettings(next);
  }, []);

  const handleContinue = () => {
    audioEngine.unlock();
    setActiveModal(null);
    setPendingLaunch('offline_continue');
  };

  const handleNewGame = () => {
    audioEngine.unlock();
    setActiveModal(null);
    setPendingLaunch('offline_new');
  };

  const handleIntroComplete = () => {
    const mode = pendingLaunch;
    if (mode === 'offline_new') {
      clearLocalSave();
      const fresh = createInitialSave();
      writeLocalSave(fresh);
      setInitialSaveState(fresh);
      engineRef.current?.loadSaveData(fresh);
      pushToast('Started a fresh adventure in Meridian City');
    } else if (mode === 'online_joined' && pendingOnlineToast) {
      pushToast(pendingOnlineToast);
      setPendingOnlineToast(null);
    }
    setPendingLaunch(null);
    setActiveModal(null);
    setScreen('playing');
  };

  const handleSaveAll = async () => {
    const eng = engineRef.current;
    if (!eng) return;
    const snap = eng.getSaveSnapshot();
    writeLocalSave(snap);
    setInitialSaveState(snap);
    if (profile) {
      await saveCloudProgress(snap);
      pushToast('Progress saved locally and synced to Firebase Cloud');
    } else {
      pushToast('Progress saved locally on device');
    }
  };

  const handleLoadLocal = () => {
    const local = loadLocalSave();
    if (!local) {
      pushToast('No local save found on this device');
      return;
    }
    engineRef.current?.loadSaveData(local);
    setInitialSaveState(local);
    setActiveModal(null);
    pushToast('Loaded local save');
  };

  const handleLoadCloud = async () => {
    const cloud = await loadCloudProgress();
    if (!cloud) {
      pushToast('No cloud save found for your account');
      return;
    }
    const base = engineRef.current?.getSaveSnapshot() || createInitialSave();
    const inferredChar: CharacterId =
      cloud.appearance?.characterId === 'lucia' ? 'lucia' : 'jason';
    const merged: SaveSlotData = {
      ...base,
      ...cloud,
      activeCharacter: inferredChar,
    };
    writeLocalSave(merged);
    engineRef.current?.loadSaveData(merged);
    setInitialSaveState(merged);
    setActiveModal(null);
    pushToast('Restored progress from Firebase Cloud Save');
  };

  const handleBuyItem = (item: ShopItem, shopName: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const ok = eng.applyShopPurchase(item, shopName);
    if (ok) {
      pushToast(`Purchased ${item.name} (-$${item.price})`);
    } else {
      pushToast('Insufficient funds');
    }
  };

  const syncSaveStateAfterClothingChange = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const snap = eng.getSaveSnapshot();
    setInitialSaveState(snap);
    if (profile) {
      saveCloudProgress(snap).catch(() => {});
    }
  };

  const snapshot = engineRef.current?.getSaveSnapshot() || initialSaveState || createInitialSave();
  const unreadSocialCount = social.notifications.filter((n) => !n.read).length;

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#060911] select-none">
      {/* 3D WebGL Viewport */}
      <div ref={canvasContainerRef} className="fixed inset-0 z-0" />

      {/* Full Startup Intro Video Overlay (Plays cleanly with zero options on Offline / Online start) */}
      {pendingLaunch !== null && <IntroVideoOverlay onComplete={handleIntroComplete} />}

      {/* Main Title Screen Overlay */}
      {pendingLaunch === null && screen === 'menu' && activeModal?.type !== 'characters' && (
        <MainMenu
          hasSavedGame={Boolean(initialSaveState)}
          savedAt={initialSaveState?.savedAt || null}
          activeCharacter={hud?.activeCharacter || snapshot.activeCharacter || 'jason'}
          profile={profile}
          controllerSettings={settings.controller}
          isMultiplayer={isMultiplayer}
          serverName={serverName}
          unreadSocialCount={unreadSocialCount}
          onContinue={handleContinue}
          onNewGame={handleNewGame}
          onOpenCharacterSelect={() => {
            const cur = hud?.activeCharacter || snapshot.activeCharacter || 'jason';
            setPreviewChar(cur);
            setPreviewAnim('idle');
            setPreviewZoom('full');
            setActiveModal({ type: 'characters' });
          }}
          onOpenMultiplayer={() => setActiveModal({ type: 'multiplayer' })}
          onOpenSocial={() => setActiveModal({ type: 'social' })}
          onOpenMissions={() => {
            setScreen('playing');
            setActiveModal({ type: 'missions' });
          }}
          onOpenGarage={() => {
            setScreen('playing');
            setActiveModal({ type: 'garage' });
          }}
          onOpenSettings={() => setActiveModal({ type: 'settings' })}
          onToast={pushToast}
        />
      )}

      {/* Live Gameplay HUD */}
      {pendingLaunch === null && screen === 'playing' && hud && (
        <GameHUD
          hud={hud}
          remotePlayers={remotePlayers}
          isMultiplayer={isMultiplayer}
          serverName={serverName}
          pingMs={pingMs}
          chatMessages={chatMessages}
          social={social}
          cashDelta={cashDelta}
          touchSettings={{
            hudScale: settings.gameplay.hudScale ?? 1,
            buttonSize: settings.gameplay.buttonSize ?? 1,
            joystickSize: settings.gameplay.joystickSize ?? 1,
            showTouchControlsAlways: settings.gameplay.showTouchControlsAlways,
            minimapScale: settings.gameplay.minimapScale ?? 1,
            joystickAnchor: settings.gameplay.joystickAnchor ?? 'below',
            joystickOffset: settings.gameplay.joystickOffset ?? 0,
          }}
          onSendChat={(text) => multiplayerClient.sendChat(text)}
          onTriggerEmote={(em: EmoteId) => engineRef.current?.triggerEmote(em)}
          onOpenMap={() => setActiveModal({ type: 'map' })}
          onOpenPause={() => setActiveModal({ type: 'pause' })}
          onOpenMissions={() => setActiveModal({ type: 'missions' })}
          onOpenGarage={() => setActiveModal({ type: 'garage' })}
          onOpenMultiplayer={() => setActiveModal({ type: 'multiplayer' })}
          onOpenCharacterSelect={() => {
            setPreviewChar(hud.activeCharacter);
            setPreviewAnim('idle');
            setPreviewZoom('full');
            setActiveModal({ type: 'characters' });
          }}
          onOpenPhone={() => setActiveModal({ type: 'phone' })}
          onSelectEquipment={(idx) => engineRef.current?.equipItem(idx)}
          onUseEquipment={() => engineRef.current?.useActiveEquipment()}
          onReloadEquipment={() => engineRef.current?.reloadEquipment()}
          onAcceptCall={() => socialClient.acceptCall()}
          onRejectCall={() => socialClient.rejectCall()}
          onEndCall={() => socialClient.endCall()}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
        />
      )}

      {/* Pause Menu Modal */}
      {activeModal?.type === 'pause' && (
        <PauseModal
          saveSnapshot={snapshot}
          isSignedIn={Boolean(profile)}
          controllerSettings={settings.controller}
          onResume={() => setActiveModal(null)}
          onSaveGame={handleSaveAll}
          onLoadLocal={handleLoadLocal}
          onLoadCloud={handleLoadCloud}
          onOpenMap={() => setActiveModal({ type: 'map' })}
          onOpenMissions={() => setActiveModal({ type: 'missions' })}
          onOpenGarage={() => setActiveModal({ type: 'garage' })}
          onOpenWardrobe={() => {
            setPreviewZoom('outfit');
            setActiveModal({ type: 'wardrobe' });
          }}
          onOpenCharacterSelect={() => {
            setPreviewChar(hud?.activeCharacter || snapshot.activeCharacter || 'jason');
            setPreviewAnim('idle');
            setPreviewZoom('full');
            setActiveModal({ type: 'characters' });
          }}
          onOpenMultiplayer={() => setActiveModal({ type: 'multiplayer' })}
          onOpenSettings={() => setActiveModal({ type: 'settings' })}
          onReturnToMenu={async () => {
            await handleSaveAll();
            setActiveModal(null);
            setScreen('menu');
          }}
        />
      )}

      {/* Live 3D Protagonist Character Selection Modal (Jason / Lucia) */}
      {activeModal?.type === 'characters' && (
        <CharacterSelectModal
          activeCharacter={hud?.activeCharacter || snapshot.activeCharacter || 'jason'}
          previewCharacter={previewChar}
          previewAnim={previewAnim}
          previewZoom={previewZoom}
          controllerSettings={settings.controller}
          onPreviewCharacter={(id, anim) => {
            setPreviewChar(id);
            setPreviewAnim(anim);
          }}
          onChangePreviewZoom={(z) => setPreviewZoom(z)}
          onRotatePreview={(deltaYaw) => engineRef.current?.rotatePreview(deltaYaw)}
          onSelectAndPlay={(id) => {
            audioEngine.unlock();
            engineRef.current?.switchCharacter(id);
            if (engineRef.current) setInitialSaveState(engineRef.current.getSaveSnapshot());
            setActiveModal(null);
            setScreen('playing');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* In-Game Smartphone App Suite Modal */}
      {activeModal?.type === 'phone' && hud && (
        <SmartphoneModal
          hud={hud}
          social={social}
          controllerSettings={settings.controller}
          onCapturePhoto={() => engineRef.current?.capturePhotoDataUrl() || null}
          onSetGps={(label, x, z) => engineRef.current?.setGpsWaypoint(label, x, z)}
          onClose={() => setActiveModal(null)}
          onToast={pushToast}
        />
      )}

      {/* Dedicated Main Menu Social Mode Hub */}
      {activeModal?.type === 'social' && (
        <SocialModeModal
          social={social}
          controllerSettings={settings.controller}
          onClose={() => setActiveModal(null)}
          onToast={pushToast}
        />
      )}

      {/* Zoomable City Atlas & GPS Modal */}
      {activeModal?.type === 'map' && hud && (
        <WorldMapModal
          hud={hud}
          remotePlayers={remotePlayers}
          controllerSettings={settings.controller}
          onSetGps={(label, x, z) => engineRef.current?.setGpsWaypoint(label, x, z)}
          onClearGps={() => engineRef.current?.clearGpsWaypoint()}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* Graphics, Audio & Xbox/PlayStation Controller Settings Modal */}
      {activeModal?.type === 'settings' && (
        <SettingsModal
          settings={settings}
          timeOfDay={hud?.timeOfDay ?? snapshot.timeOfDay}
          weather={hud?.weather ?? snapshot.weather}
          onUpdateSettings={handleUpdateSettings}
          onSetTimeOfDay={(h) => engineRef.current?.setTimeOfDay(h)}
          onSetWeather={(w: WeatherType) => engineRef.current?.setWeather(w)}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* Online Multiplayer, Server Browser, Friends & Google/Facebook Auth Modal */}
      {activeModal?.type === 'multiplayer' && (
        <MultiplayerModal
          profile={profile}
          friendCode={social.friendCode}
          appearance={snapshot.appearance}
          controllerSettings={settings.controller}
          isConnected={isMultiplayer}
          currentServerName={serverName}
          inviteCode={inviteCode}
          onProfileChange={setProfile}
          onClose={() => setActiveModal(null)}
          onToast={pushToast}
        />
      )}

      {/* Shop, Inventory & 3D Clothing Studio Modal */}
      {activeModal?.type === 'shop' && (
        <ShopModal
          shopId={activeModal.shopId}
          cash={hud?.cash ?? snapshot.cash}
          ownedVehicles={hud?.ownedVehicles ?? snapshot.ownedVehicles}
          ownedClothingIds={snapshot.ownedClothingIds || []}
          savedOutfits={snapshot.savedOutfits || []}
          appearance={snapshot.appearance}
          previewZoom={previewZoom}
          inventory={snapshot.inventory}
          history={snapshot.purchaseHistory}
          controllerSettings={settings.controller}
          onBuy={handleBuyItem}
          onPreviewAppearance={(ap) => engineRef.current?.setPreviewAppearance(ap)}
          onPurchaseClothing={(itemId, selectedColor) => {
            const res = engineRef.current?.purchaseClothingItem(itemId, selectedColor) || {
              ok: false,
              message: 'Engine unavailable',
            };
            syncSaveStateAfterClothingChange();
            return res;
          }}
          onEquipClothing={(itemId, selectedColor) => {
            const ok = engineRef.current?.equipClothingItem(itemId, selectedColor) ?? false;
            syncSaveStateAfterClothingChange();
            return ok;
          }}
          onSaveOutfit={(name, tag, ap) => {
            engineRef.current?.saveOutfitPreset(name, tag, ap);
            syncSaveStateAfterClothingChange();
          }}
          onApplyOutfit={(presetId) => {
            engineRef.current?.applyOutfitPreset(presetId);
            syncSaveStateAfterClothingChange();
          }}
          onDeleteOutfit={(presetId) => {
            engineRef.current?.deleteOutfitPreset(presetId);
            syncSaveStateAfterClothingChange();
          }}
          onChangeZoom={(z) => setPreviewZoom(z)}
          onRotatePreview={(deltaYaw) => engineRef.current?.rotatePreview(deltaYaw)}
          onClose={() => {
            engineRef.current?.setPreviewAppearance(null);
            setActiveModal(null);
          }}
        />
      )}

      {/* Wardrobe Customization & 3D Fitting Studio Modal */}
      {activeModal?.type === 'wardrobe' && (
        <WardrobeModal
          appearance={snapshot.appearance}
          ownedClothingIds={snapshot.ownedClothingIds || []}
          savedOutfits={snapshot.savedOutfits || []}
          previewZoom={previewZoom}
          controllerSettings={settings.controller}
          onChange={(next: PlayerAppearance) => {
            engineRef.current?.updateAppearance(next);
            engineRef.current?.setPreviewAppearance(next);
            if (engineRef.current) writeLocalSave(engineRef.current.getSaveSnapshot());
            syncSaveStateAfterClothingChange();
          }}
          onEquipClothing={(itemId, selectedColor) => {
            const ok = engineRef.current?.equipClothingItem(itemId, selectedColor) ?? false;
            syncSaveStateAfterClothingChange();
            return ok;
          }}
          onSaveOutfit={(name, tag, ap) => {
            engineRef.current?.saveOutfitPreset(name, tag, ap);
            syncSaveStateAfterClothingChange();
          }}
          onApplyOutfit={(presetId) => {
            engineRef.current?.applyOutfitPreset(presetId);
            syncSaveStateAfterClothingChange();
          }}
          onDeleteOutfit={(presetId) => {
            engineRef.current?.deleteOutfitPreset(presetId);
            syncSaveStateAfterClothingChange();
          }}
          onChangeZoom={(z) => setPreviewZoom(z)}
          onRotatePreview={(deltaYaw) => engineRef.current?.rotatePreview(deltaYaw)}
          onClose={() => {
            engineRef.current?.setPreviewAppearance(null);
            setActiveModal(null);
          }}
        />
      )}

      {/* Garage Vehicle Selector Modal */}
      {activeModal?.type === 'garage' && (
        <GarageModal
          ownedVehicles={hud?.ownedVehicles ?? snapshot.ownedVehicles}
          activeVehicleId={snapshot.activeVehicleId}
          controllerSettings={settings.controller}
          onSelectVehicle={(specId) => {
            engineRef.current?.summonOwnedVehicleNearby(specId);
            if (engineRef.current) writeLocalSave(engineRef.current.getSaveSnapshot());
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* Missions Modal */}
      {activeModal?.type === 'missions' && (
        <MissionModal
          activeMissionId={hud?.activeMission?.def.id ?? null}
          completedIds={hud?.completedMissions ?? snapshot.completedMissions}
          controllerSettings={settings.controller}
          onStartMission={(m) => engineRef.current?.startMission(m.id)}
          onAbandon={() => {
            engineRef.current?.abandonMission();
            pushToast('Mission abandoned');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* NPC Dialogue & ATM Stipend Overlay */}
      {activeModal?.type === 'dialogue' && (
        <DialogueOverlay
          title={activeModal.title}
          body={activeModal.body}
          isAtm={activeModal.isAtm}
          cash={hud?.cash ?? snapshot.cash}
          controllerSettings={settings.controller}
          onAtmBonus={() => {
            engineRef.current?.modifyCash(250);
            audioEngine.playPurchase();
            pushToast('Deposited +$250 Meridian Citizen Stipend');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* Toast Notifications */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="bg-[#0b0f17]/95 border border-amber-400/50 text-slate-100 text-xs sm:text-sm font-medium px-4 py-2 rounded-lg shadow-xl"
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
