'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  X,
  RotateCcw,
  Play,
  Pause,
  Box,
  Waves,
  Flame,
  Compass,
  Sun,
  Sunset,
  Moon,
  Sparkles,
  CloudRain,
  Camera,
  Gamepad2,
  Trophy,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { useTelemetryStore } from '@/services/telemetryStore';

interface EaSup3DTerrainModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPreset?: 'ALL' | 'DAM' | 'DOWNSTREAM' | 'FOREST';
}

type CameraPreset = 'ALL' | 'DAM' | 'DOWNSTREAM' | 'FOREST';
type TimeOfDay = 'DAY' | 'SUNSET' | 'NIGHT';
type WeatherMode = 'AUTO' | 'CLEAR' | 'STORM';

interface HudLabelItem {
  id: string;
  title: string;
  subtitle: string;
  worldPos: THREE.Vector3;
}

interface GameCheckpoint {
  id: string;
  title: string;
  fact: string;
  x: number;
  z: number;
}

const EXPLORATION_CHECKPOINTS: GameCheckpoint[] = [
  {
    id: 'cp_thuong',
    title: 'Hồ Ea Súp Thượng',
    fact: 'Công trình đại thủy nông dung tích 146.9 triệu m³, điều tiết nước tưới và cắt lũ cho toàn xã Ea Súp.',
    x: 6.9,
    z: 1.2,
  },
  {
    id: 'cp_dap',
    title: 'Đập Chính 3 Cửa Tràn',
    fact: 'Hệ thống 3 cửa van cung vận hành theo QĐ 1694/QĐ-UBND, tự động mở 0–3 cửa theo lưu lượng xả Q.',
    x: 2.55,
    z: 0.4,
  },
  {
    id: 'cp_ha',
    title: 'Hồ Ea Súp Hạ (Cấm Lồng Bè)',
    fact: 'Vùng bảo vệ nghiêm ngặt nguồn nước thô sinh hoạt — Quy tắc bất biến: Tuyệt đối cấm nuôi thủy sản lồng bè.',
    x: -1.5,
    z: -1.8,
  },
  {
    id: 'cp_tk293',
    title: 'Rừng Khộp Tiểu Khu 293',
    fact: 'Vùng rừng khộp trọng điểm dễ cháy mùa khô, giám sát liên tục bởi cảm biến IoT & vệ tinh NASA FIRMS 375m.',
    x: -1.9,
    z: 7.4,
  },
  {
    id: 'cp_hadu',
    title: 'Vùng Hạ Du 9 Thôn & QL14C',
    fact: 'Gồm Thôn Đoàn Kết, Thôn 5–11 và Bình Lợi, được bảo vệ bằng kịch bản cảnh báo thủy lực 2D MIKE FLOOD.',
    x: -6.2,
    z: -4.8,
  },
];

// Hàm tính cao độ địa hình chuẩn hóa Ea Súp (khớp hướng Đông-Nam -> Tây-Bắc)
function sampleTerrainHeight(x: number, z: number): number {
  let h = 0.72;

  // 1. Lòng Hồ Ea Súp Thượng ở phía Đông-Nam (x: 3.4..10.5, z: -2.5..5.5)
  const dUpper = Math.hypot((x - 6.9) / 3.6, (z - 1.2) / 3.5);
  if (dUpper < 1.35) {
    h -= Math.max(0, 1.35 - dUpper) * 1.18;
  }

  // Nhánh phụ phía Đông-Bắc của Hồ Thượng
  const dUpperBranch = Math.hypot((x - 8.2) / 2.2, (z + 2.8) / 2.4);
  if (dUpperBranch < 1.05) {
    h -= Math.max(0, 1.05 - dUpperBranch) * 0.78;
  }

  // 2. Tuyến sông Ea Súp & vùng trũng hạ du chảy từ Đập (2.5, 0.2) -> Tây-Bắc (-9.5, -8.5)
  const tRiver = Math.max(0, Math.min(1, (2.6 - x) / 12.2));
  const riverCenterZ = 0.2 - tRiver * 8.4 + Math.sin(tRiver * 4.5) * 0.65;
  const distToRiver = Math.abs(z - riverCenterZ);
  const riverWidth = 0.95 + tRiver * 1.55;
  if (x < 2.8 && distToRiver < riverWidth + 1.8) {
    const k = Math.max(0, 1 - distToRiver / (riverWidth + 1.8));
    h -= k * k * (0.76 + (1 - tRiver) * 0.16);
  }

  // 3. Lòng Hồ Ea Súp Hạ (-1.5, -1.8) & Hồ Trung Chuyển (-3.8, -3.5)
  const dLower = Math.hypot((x + 1.5) / 1.45, (z + 1.8) / 1.15);
  if (dLower < 1.15) h -= (1.15 - dLower) * 0.56;

  const dMid = Math.hypot((x + 3.8) / 1.15, (z + 3.5) / 0.95);
  if (dMid < 1.1) h -= (1.1 - dMid) * 0.44;

  // 4. Đồi rừng khộp Tiểu khu 293 ở phía Nam (z: 4.5..10.5, x: -7.5..3.5)
  const dForest = Math.hypot((x + 2.2) / 5.4, (z - 7.6) / 3.1);
  if (dForest < 1.32) {
    h += Math.pow(Math.max(0, 1.32 - dForest), 1.45) * 2.15;
  }

  // 5. Dãy núi biên phía Đông-Bắc & Tây-Nam tạo thung lũng tự nhiên
  const dNorthHill = Math.hypot((x - 5.2) / 4.2, (z + 8.6) / 2.6);
  if (dNorthHill < 1.2) {
    h += Math.pow(Math.max(0, 1.2 - dNorthHill), 1.4) * 1.85;
  }
  const dSouthEastRidge = Math.hypot((x - 9.8) / 2.6, (z - 7.5) / 3.2);
  if (dSouthEastRidge < 1.2) {
    h += Math.pow(Math.max(0, 1.2 - dSouthEastRidge), 1.4) * 2.0;
  }

  // Gợn địa hình tự nhiên đa tầng
  h += Math.sin(x * 0.72 + z * 0.45) * 0.14;
  h += Math.cos(x * 1.55 - z * 1.25) * 0.065;
  h += Math.sin(x * 3.1 + z * 2.7) * 0.025;

  return Math.max(-0.68, h);
}

export const EaSup3DTerrainModal: React.FC<EaSup3DTerrainModalProps> = ({
  isOpen,
  onClose,
  initialPreset = 'ALL',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const { iotData, hydraulicModel, scenarioId, setIotData, updateHoThuongElevation, applyMikeFloodScenario } =
    useTelemetryStore();

  const [activePreset, setActivePreset] = useState<CameraPreset>(initialPreset);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('DAY');
  const [weatherMode, setWeatherMode] = useState<WeatherMode>('AUTO');
  const [autoRotate, setAutoRotate] = useState<boolean>(false);

  // Trạng thái Game Sinh Tồn 3D (Survival Game Mode)
  const [gameMode, setGameMode] = useState<boolean>(false);
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const [activeDiscovery, setActiveDiscovery] = useState<GameCheckpoint | null>(null);
  const [hp, setHp] = useState<number>(100);
  const [energy, setEnergy] = useState<number>(100);
  const [score, setScore] = useState<number>(0);
  const [survivalSec, setSurvivalSec] = useState<number>(0);
  const [hazardMsg, setHazardMsg] = useState<string>('');
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [woodCount, setWoodCount] = useState<number>(0);
  const [fishCount, setFishCount] = useState<number>(0);
  const [firstAidCount, setFirstAidCount] = useState<number>(0);
  const [nearAction, setNearAction] = useState<{ tree: boolean; water: boolean; safe: boolean; swimming: boolean }>({
    tree: false,
    water: false,
    safe: false,
    swimming: false,
  });
  const [firstAidLesson, setFirstAidLesson] = useState<{ title: string; steps: string } | null>(null);
  const [actionToast, setActionToast] = useState<string>('');
  const [showBackpack, setShowBackpack] = useState<boolean>(false);
  const [equippedTool, setEquippedTool] = useState<'NONE' | 'AXE' | 'ROD'>('NONE');
  const [gameEnv, setGameEnv] = useState({ z: 216.3, q: 45, temp: 32.4, smoke: 11 });
  const [playerLevel, setPlayerLevel] = useState<number>(1);
  const [playerXp, setPlayerXp] = useState<number>(0);
  const [xpToNext, setXpToNext] = useState<number>(100);
  const [levelUpBanner, setLevelUpBanner] = useState<{ level: number; title: string } | null>(null);

  const getLevelTitle = (lvl: number) => {
    if (lvl <= 1) return 'Người Mới Sinh Tồn';
    if (lvl === 2) return 'Trinh Sát Rừng Xanh';
    if (lvl === 3) return 'Ngư Dân Vùng Lũ';
    if (lvl === 4) return 'Chiến Sĩ Cứu Hộ';
    if (lvl === 5) return 'Bậc Thầy Sinh Tồn';
    return `Huyền Thoại Ea Súp`;
  };
  const getXpForNextLevel = (lvl: number) => 100 + (lvl - 1) * 60;
  const getMaxHp = (lvl: number) => 100 + (lvl - 1) * 15;
  const getMaxEnergy = (lvl: number) => 100 + (lvl - 1) * 10;
  const calcGameQ = (z: number) =>
    z < 217.54
      ? 45
      : z < 217.58
      ? Math.round(100 + ((z - 217.54) / 0.04) * 250)
      : z < 217.85
      ? Math.round(350 + ((z - 217.58) / 0.27) * 250)
      : z < 218.46
      ? Math.round(600 + ((z - 217.85) / 0.61) * 475)
      : 1075;
  const equippedToolRef = useRef<'NONE' | 'AXE' | 'ROD'>('NONE');
  equippedToolRef.current = equippedTool;

  const keysPressedRef = useRef<Record<string, boolean>>({});
  const playerStateRef = useRef({
    x: -0.5,
    z: 2.8,
    yaw: 0,
    hp: 100,
    energy: 100,
    score: 0,
    time: 0,
    dead: false,
    nearTree: false,
    nearWater: false,
    inSafe: false,
    axeTimer: 0,
    fishTimer: 0,
    fishCount: 0,
    woodCount: 0,
    chopRequested: false,
    level: 1,
    xp: 0,
    xpToNext: 100,
  });
  const gameModeRef = useRef(gameMode);
  gameModeRef.current = gameMode;
  const discoveredRef = useRef<string[]>(discoveredIds);
  discoveredRef.current = discoveredIds;

  const showToastMsg = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast((cur) => (cur === msg ? '' : cur)), 2800);
  };

  const grantSurvivalXp = (amount: number) => {
    if (amount <= 0) return;
    const ps = playerStateRef.current;
    ps.xp += amount;
    let leveledUp = false;
    while (ps.xp >= ps.xpToNext) {
      ps.xp -= ps.xpToNext;
      ps.level += 1;
      ps.xpToNext = getXpForNextLevel(ps.level);
      ps.hp = getMaxHp(ps.level);
      ps.energy = getMaxEnergy(ps.level);
      leveledUp = true;
    }
    if (leveledUp) {
      const title = getLevelTitle(ps.level);
      setLevelUpBanner({ level: ps.level, title });
      setTimeout(() => setLevelUpBanner(null), 3200);
      showToastMsg(`⭐ THĂNG CẤP LV.${ps.level}: ${title}! (+15 Max HP, +10 Max Năng lượng, Hồi đầy 100%)`);
    }
  };

  const resetSurvivalGame = () => {
    playerStateRef.current = {
      x: -0.5,
      z: 2.8,
      yaw: 0,
      hp: 100,
      energy: 100,
      score: 0,
      time: 0,
      dead: false,
      nearTree: false,
      nearWater: false,
      inSafe: false,
      axeTimer: 0,
      fishTimer: 0,
      fishCount: 0,
      woodCount: 0,
      chopRequested: false,
      level: 1,
      xp: 0,
      xpToNext: 100,
    };
    discoveredRef.current = [];
    setDiscoveredIds([]);
    setActiveDiscovery(null);
    setHp(100);
    setEnergy(100);
    setScore(0);
    setSurvivalSec(0);
    setWoodCount(0);
    setFishCount(0);
    setFirstAidCount(0);
    setFirstAidLesson(null);
    setHazardMsg('');
    setGameOver(false);
    setPlayerLevel(1);
    setPlayerXp(0);
    setXpToNext(100);
    setLevelUpBanner(null);
  };

  const handleChopTree = () => {
    if (!playerStateRef.current.nearTree) return;
    playerStateRef.current.axeTimer = 0.65;
    playerStateRef.current.chopRequested = true;
    const nextWood = playerStateRef.current.woodCount + 1;
    playerStateRef.current.woodCount = nextWood;
    setWoodCount(nextWood);

    if (nextWood > 5) {
      playerStateRef.current.score = Math.max(0, playerStateRef.current.score - 100);
      playerStateRef.current.energy = Math.max(0, playerStateRef.current.energy - 15);
      setScore(playerStateRef.current.score);
      setEnergy(Math.round(playerStateRef.current.energy));
      showToastMsg('🚨 BÁO ĐỘNG PHÁ RỪNG! Đã chặt quá 5 cây (-100 PTS, Kiểm lâm cảnh báo!)');
    } else {
      playerStateRef.current.score += 60;
      grantSurvivalXp(25);
      setScore(playerStateRef.current.score);
      showToastMsg(`🪓 Vung rìu chặt cây: +1 Gỗ (+25 XP, ${nextWood}/5 giới hạn bảo vệ rừng)`);
    }
  };

  const handleFish = () => {
    if (!playerStateRef.current.nearWater) return;
    playerStateRef.current.fishTimer = 1.1;
    const fishes = ['Cá Lóc', 'Cá Trê', 'Cá Chép', 'Cá Rô'];
    const caught = fishes[Math.floor(Math.random() * fishes.length)];
    const nextFish = playerStateRef.current.fishCount + 1;
    playerStateRef.current.fishCount = nextFish;
    setFishCount(nextFish);
    playerStateRef.current.energy = Math.min(getMaxEnergy(playerStateRef.current.level), playerStateRef.current.energy + 18);
    playerStateRef.current.score += 80;
    grantSurvivalXp(35);
    setEnergy(Math.round(playerStateRef.current.energy));
    setScore(playerStateRef.current.score);
    showToastMsg(`🎣 Quăng cần câu được ${caught}! (+35 XP, Balo Cá: ${nextFish} con)`);
  };

  const handleLearnFirstAid = () => {
    if (!playerStateRef.current.inSafe) return;
    const lessons = [
      {
        title: 'Sơ cứu Đuối nước (Lũ quét)',
        steps: '1. Đưa nạn nhân lên chỗ cao khô ráo. 2. Kiểm tra đường thở & gọi 115. 3. Ép tim ngoài lồng ngực & thổi ngạt đúng nhịp nếu ngừng thở, giữ ấm cơ thể.',
      },
      {
        title: 'Sơ cứu Bỏng Lửa Cháy rừng',
        steps: '1. Dập lửa bằng cách lăn trên đất hoặc trùm khăn ướt. 2. Làm mát vùng bỏng bằng nước sạch 15–20 phút. 3. Không bôi kem đánh răng/mỡ, che bằng gạc vô trùng.',
      },
      {
        title: 'Sơ cứu Ngạt Khói CO',
        steps: '1. Đưa ngay ra khu vực thoáng gió sạch. 2. Nới lỏng quần áo, đặt nằm nghiêng an toàn. 3. Theo dõi nhịp thở và chuyển tới Trạm Y tế xã Ea Súp.',
      },
    ];
    const lesson = lessons[firstAidCount % lessons.length];
    setFirstAidLesson(lesson);
    setFirstAidCount((c) => c + 1);
    playerStateRef.current.hp = Math.min(getMaxHp(playerStateRef.current.level), playerStateRef.current.hp + 30);
    playerStateRef.current.score += 120;
    grantSurvivalXp(40);
    setHp(Math.round(playerStateRef.current.hp));
    setScore(playerStateRef.current.score);
  };

  const handleCookFood = () => {
    if (fishCount < 1 || woodCount < 1) return;
    setFishCount((f) => f - 1);
    setWoodCount((w) => w - 1);
    playerStateRef.current.hp = Math.min(getMaxHp(playerStateRef.current.level), playerStateRef.current.hp + 40);
    playerStateRef.current.energy = Math.min(getMaxEnergy(playerStateRef.current.level), playerStateRef.current.energy + 40);
    playerStateRef.current.score += 150;
    grantSurvivalXp(50);
    setHp(Math.round(playerStateRef.current.hp));
    setEnergy(Math.round(playerStateRef.current.energy));
    setScore(playerStateRef.current.score);
    showToastMsg('🔥 Nấu cá sưởi ấm: +40 HP, +40 Năng lượng & +50 XP (+150 PTS)');
  };

  const simStateRef = useRef({
    hoThuongZ: iotData.hoThuong.elevation,
    dischargeQ: iotData.hoThuong.discharge,
    hoHaZ: iotData.hoHa.elevation,
    floodTotalHa: hydraulicModel.totalFloodedAreaHa,
    affectedHouseholds: hydraulicModel.affectedHouseholds,
    tk293Temp: iotData.tk293.temperature,
    tk293Smoke: iotData.tk293.smokeCo,
    hoTrungChuyenDO: iotData.hoTrungChuyen.dissolvedOxygen,
    hoTrungChuyenPH: iotData.hoTrungChuyen.ph,
    scenarioId,
    autoRotate,
    timeOfDay,
    weatherMode,
  });

  simStateRef.current = {
    hoThuongZ: gameMode ? gameEnv.z : iotData.hoThuong.elevation,
    dischargeQ: gameMode ? gameEnv.q : iotData.hoThuong.discharge,
    hoHaZ: iotData.hoHa.elevation,
    floodTotalHa: hydraulicModel.totalFloodedAreaHa,
    affectedHouseholds: hydraulicModel.affectedHouseholds,
    tk293Temp: gameMode ? gameEnv.temp : iotData.tk293.temperature,
    tk293Smoke: gameMode ? gameEnv.smoke : iotData.tk293.smokeCo,
    hoTrungChuyenDO: iotData.hoTrungChuyen.dissolvedOxygen,
    hoTrungChuyenPH: iotData.hoTrungChuyen.ph,
    scenarioId,
    autoRotate,
    timeOfDay,
    weatherMode,
  };

  const cameraFlyRef = useRef<{
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  }>({
    active: false,
    targetPos: new THREE.Vector3(-14.5, 13.2, 16.2),
    targetLook: new THREE.Vector3(0.5, 0.4, -0.5),
  });

  const applyCameraPreset = (preset: CameraPreset) => {
    setActivePreset(preset);
    setAutoRotate(false);
    if (preset === 'ALL') {
      cameraFlyRef.current = {
        active: true,
        targetPos: new THREE.Vector3(-14.5, 13.2, 16.2),
        targetLook: new THREE.Vector3(0.5, 0.4, -0.5),
      };
    } else if (preset === 'DAM') {
      cameraFlyRef.current = {
        active: true,
        targetPos: new THREE.Vector3(-3.6, 5.5, 7.2),
        targetLook: new THREE.Vector3(2.6, 0.7, 0.4),
      };
    } else if (preset === 'DOWNSTREAM') {
      cameraFlyRef.current = {
        active: true,
        targetPos: new THREE.Vector3(-13.5, 7.8, 5.0),
        targetLook: new THREE.Vector3(-4.8, 0.2, -3.8),
      };
    } else if (preset === 'FOREST') {
      cameraFlyRef.current = {
        active: true,
        targetPos: new THREE.Vector3(5.6, 8.0, 15.8),
        targetLook: new THREE.Vector3(-2.0, 1.3, 7.2),
      };
    }
  };

  useEffect(() => {
    if (isOpen) {
      applyCameraPreset(initialPreset);
    }
  }, [isOpen, initialPreset]);

  const handleCapture3D = () => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `ea-sup-3d-${Date.now()}.png`;
    a.click();
  };

  useEffect(() => {
    if (!isOpen) return;
    const container = mountRef.current;
    if (!container) return;

    // 1. Scene, Camera, WebGLRenderer + Post-Processing UnrealBloomPass
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x162638, 0.014);

    const width = container.clientWidth || 1000;
    const height = container.clientHeight || 620;

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 180);
    camera.position.set(-14.5, 13.2, 16.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    rendererRef.current = renderer;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Post-processing Composer với UnrealBloomPass (HiDPI sắc nét)
    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.42, 0.5, 0.86);
    composer.addPass(bloomPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.5, 0.4, -0.5);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.465;
    controls.minPolarAngle = 0.16;
    controls.minDistance = 7.0;
    controls.maxDistance = 58;
    controls.update();

    const cancelFly = () => {
      cameraFlyRef.current.active = false;
    };
    controls.addEventListener('start', cancelFly);

    // Keyboard listeners cho Game Sinh Tồn 3D (WASD / Mũi tên + Shift tăng tốc)
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keysPressedRef.current[k] = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // 2. Bầu trời Sky Dome Shader
    const skyUniforms = {
      uTopColor: { value: new THREE.Color(0x1e64b8) },
      uHorizonColor: { value: new THREE.Color(0x88c5ee) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.62, -0.35).normalize() },
      uSunColor: { value: new THREE.Color(0xfff1c9) },
      uTime: { value: 0 },
      uStorm: { value: 0 },
    };

    const skyGeo = new THREE.SphereGeometry(90, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uTime;
        uniform float uStorm;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 1.15, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.62));
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunAmt, 14.0) * 0.35 * (1.0 - uStorm * 0.75);
          col += uSunColor * smoothstep(0.9965, 0.9994, sunAmt) * 1.8 * (1.0 - uStorm * 0.85);
          float cloud = sin(dir.x * 6.0 + uTime * 0.08) * cos(dir.z * 5.0 - uTime * 0.05);
          cloud += sin(dir.x * 13.0 - uTime * 0.12) * 0.4;
          float cloudMask = smoothstep(0.32, 1.05, cloud) * smoothstep(0.04, 0.28, dir.y) * (0.18 + uStorm * 0.28);
          vec3 cloudCol = mix(vec3(1.0, 0.98, 0.95), vec3(0.24, 0.28, 0.36), uStorm);
          col = mix(col, cloudCol, cloudMask);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // 3. Ánh sáng PBR + Sấm chớp
    const hemiLight = new THREE.HemisphereLight(0xbbe2ff, 0x2c3b24, 0.82);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5de, 2.25);
    sunLight.position.set(18, 22, -12);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 65;
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 16;
    sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x6eb8ff, 0.48);
    rimLight.position.set(-14, 10, 14);
    scene.add(rimLight);

    const lightningLight = new THREE.PointLight(0xcbe8ff, 0, 50);
    lightningLight.position.set(-3, 14, -2);
    scene.add(lightningLight);

    // 4. Địa hình 3D mở rộng (34x34, 160x160) + Thành cắt địa tầng
    const TERRAIN_SIZE = 34;
    const SEG = 160;
    const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, SEG, SEG);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const vy = sampleTerrainHeight(vx, vz);
      posAttr.setY(i, vy);

      const hx = sampleTerrainHeight(vx + 0.18, vz);
      const hz = sampleTerrainHeight(vx, vz + 0.18);
      const slope = Math.hypot(hx - vy, hz - vy) / 0.18;

      if (vy < -0.15) {
        tmpColor.setRGB(0.14, 0.21, 0.19);
      } else if (vy < 0.25) {
        tmpColor.setRGB(0.38, 0.34, 0.23);
      } else if (slope > 0.65) {
        tmpColor.setRGB(0.39, 0.27, 0.19);
      } else if (vy > 1.25) {
        tmpColor.setRGB(0.12, 0.34, 0.17);
      } else {
        const mixG = 0.38 + Math.sin(vx * 0.9 + vz * 0.7) * 0.05;
        tmpColor.setRGB(0.20, mixG, 0.19);
      }

      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    // Texture Bump địa hình vi mô (256x256) tạo độ sần sắc nét như Unreal Engine
    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = 256;
    bumpCanvas.height = 256;
    const bCtx = bumpCanvas.getContext('2d')!;
    const bImg = bCtx.createImageData(256, 256);
    for (let i = 0; i < bImg.data.length; i += 4) {
      const v = 95 + Math.floor(Math.random() * 110);
      bImg.data[i] = v;
      bImg.data[i + 1] = v;
      bImg.data[i + 2] = v;
      bImg.data[i + 3] = 255;
    }
    bCtx.putImageData(bImg, 0, 0);
    const terrainBumpTex = new THREE.CanvasTexture(bumpCanvas);
    terrainBumpTex.wrapS = THREE.RepeatWrapping;
    terrainBumpTex.wrapT = THREE.RepeatWrapping;
    terrainBumpTex.repeat.set(16, 16);

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: terrainBumpTex,
      bumpScale: 0.08,
      roughness: 0.86,
      metalness: 0.05,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = true;
    scene.add(terrainMesh);

    // Thành cắt địa tầng 3D
    const BASE_BOTTOM = -1.65;
    const skirtVertices: number[] = [];
    const skirtColors: number[] = [];
    const half = TERRAIN_SIZE / 2;

    const pushSkirtQuad = (x1: number, z1: number, x2: number, z2: number) => {
      const y1 = sampleTerrainHeight(x1, z1);
      const y2 = sampleTerrainHeight(x2, z2);
      skirtVertices.push(
        x1, y1, z1, x1, BASE_BOTTOM, z1, x2, y2, z2,
        x2, y2, z2, x1, BASE_BOTTOM, z1, x2, BASE_BOTTOM, z2
      );
      const topC = [0.24, 0.19, 0.15];
      const botC = [0.07, 0.09, 0.13];
      skirtColors.push(...topC, ...botC, ...topC, ...topC, ...botC, ...botC);
    };

    const step = TERRAIN_SIZE / SEG;
    for (let i = 0; i < SEG; i++) {
      const a = -half + i * step;
      const b = a + step;
      pushSkirtQuad(a, half, b, half);
      pushSkirtQuad(b, -half, a, -half);
      pushSkirtQuad(half, b, half, a);
      pushSkirtQuad(-half, a, -half, b);
    }

    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtVertices, 3));
    skirtGeo.setAttribute('color', new THREE.Float32BufferAttribute(skirtColors, 3));
    skirtGeo.computeVertexNormals();
    const skirtMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.08,
    });
    scene.add(new THREE.Mesh(skirtGeo, skirtMat));

    const plinthGeo = new THREE.BoxGeometry(TERRAIN_SIZE + 0.5, 0.35, TERRAIN_SIZE + 0.5);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x0b1322,
      roughness: 0.38,
      metalness: 0.68,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.y = BASE_BOTTOM - 0.18;
    scene.add(plinthMesh);

    // 5. Mặt nước GLSL động
    const waterUniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.55, 0.62, -0.35).normalize() },
      uDeepColor: { value: new THREE.Color(0x064e6e) },
      uShallowColor: { value: new THREE.Color(0x18a2c8) },
      uFoamColor: { value: new THREE.Color(0xe6f8ff) },
    };

    const createWaterMaterial = () =>
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          uTime: waterUniforms.uTime,
          uSunDir: waterUniforms.uSunDir,
          uDeepColor: { value: waterUniforms.uDeepColor.value.clone() },
          uShallowColor: { value: waterUniforms.uShallowColor.value.clone() },
          uFoamColor: waterUniforms.uFoamColor,
          uOpacity: { value: 0.84 },
        },
        vertexShader: `
          uniform float uTime;
          varying vec3 vWorldPos;
          varying vec3 vNormal;
          varying float vWave;
          void main() {
            vec3 p = position;
            float w1 = sin(p.x * 2.2 + uTime * 2.1) * cos(p.z * 1.9 - uTime * 1.6) * 0.025;
            float w2 = sin((p.x + p.z) * 4.5 - uTime * 3.0) * 0.012;
            p.y += w1 + w2;
            vWave = w1 + w2;
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vWorldPos = wp.xyz;
            float dx = cos(p.x * 2.2 + uTime * 2.1) * 0.055;
            float dz = -sin(p.z * 1.9 - uTime * 1.6) * 0.048;
            vNormal = normalize(vec3(-dx, 1.0, -dz));
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          uniform vec3 uDeepColor;
          uniform vec3 uShallowColor;
          uniform vec3 uFoamColor;
          uniform float uOpacity;
          varying vec3 vWorldPos;
          varying vec3 vNormal;
          varying float vWave;
          void main() {
            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 N = normalize(vNormal);
            vec3 L = normalize(uSunDir);
            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
            vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(0.45 + vWave * 10.0, 0.0, 1.0));
            vec3 skyRefl = vec3(0.65, 0.86, 0.98);
            vec3 col = mix(baseCol, skyRefl, fresnel * 0.55);
            vec3 H = normalize(L + V);
            float spec = pow(max(dot(N, H), 0.0), 96.0);
            col += vec3(1.0, 0.96, 0.86) * spec * 1.35;
            float foam = smoothstep(0.022, 0.036, vWave);
            col = mix(col, uFoamColor, foam * 0.35);
            gl_FragColor = vec4(col, uOpacity);
          }
        `,
      });

    const upperWaterGeo = new THREE.PlaneGeometry(14.2, 16.5, 48, 48);
    upperWaterGeo.rotateX(-Math.PI / 2);
    const upperWaterMat = createWaterMaterial();
    const upperWaterMesh = new THREE.Mesh(upperWaterGeo, upperWaterMat);
    upperWaterMesh.position.set(9.8, 0.45, 0.9);
    scene.add(upperWaterMesh);

    const lowerWaterGeo = new THREE.PlaneGeometry(19.5, 25.0, 64, 64);
    lowerWaterGeo.rotateX(-Math.PI / 2);
    const lowerWaterMat = createWaterMaterial();
    const lowerWaterMesh = new THREE.Mesh(lowerWaterGeo, lowerWaterMat);
    lowerWaterMesh.position.set(-7.4, 0.12, -3.6);
    scene.add(lowerWaterMesh);

    // 6. Đập chính Ea Súp Thượng & 3 Cửa van nâng hạ
    const damGroup = new THREE.Group();
    damGroup.position.set(2.55, 0, 0.4);
    scene.add(damGroup);

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.72,
      metalness: 0.12,
    });
    const darkConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.8,
      metalness: 0.15,
    });

    const damBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.55, 5.4), concreteMat);
    damBody.position.set(0, 0.25, 0);
    damBody.castShadow = true;
    damBody.receiveShadow = true;
    damGroup.add(damBody);

    const damRoad = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 5.6), darkConcreteMat);
    damRoad.position.set(0, 1.04, 0);
    damRoad.castShadow = true;
    damGroup.add(damRoad);

    const gateMeshes: THREE.Mesh[] = [];
    const gateOffsets = [-0.95, 0, 0.95];
    const pierOffsets = [-1.45, -0.48, 0.48, 1.45];

    pierOffsets.forEach((pz) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.85, 0.22), concreteMat);
      pier.position.set(0, 0.55, pz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      damGroup.add(pier);
    });

    const gateMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.42,
      metalness: 0.55,
    });

    gateOffsets.forEach((gz) => {
      const gate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.74), gateMat);
      gate.position.set(-0.46, 0.52, gz);
      gate.castShadow = true;
      damGroup.add(gate);
      gateMeshes.push(gate);
    });

    const damBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 2.2,
    });
    const damBeacon1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), damBeaconMat);
    damBeacon1.position.set(0, 1.58, -1.45);
    damGroup.add(damBeacon1);
    const damBeacon2 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), damBeaconMat);
    damBeacon2.position.set(0, 1.58, 1.45);
    damGroup.add(damBeacon2);

    // Đèn đường dọc mặt đập chính (sáng rực vào buổi Chiều/Đêm)
    const damLampMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: 0xffb703,
      emissiveIntensity: 1.8,
    });
    [-2.2, -1.3, -0.4, 0.4, 1.3, 2.2].forEach((lz) => {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6),
        darkConcreteMat
      );
      pole.position.set(0.45, 1.32, lz);
      damGroup.add(pole);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), damLampMat);
      lamp.position.set(0.45, 1.54, lz);
      damGroup.add(lamp);
    });

    // Helper tạo texture hạt mềm chuẩn game
    const makeSoftTex = (c0: string, c1: string, c2: string) => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const g = c.getContext('2d')!;
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      gr.addColorStop(0, c0);
      gr.addColorStop(0.45, c1);
      gr.addColorStop(1, c2);
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      const tx = new THREE.CanvasTexture(c);
      tx.needsUpdate = true;
      return tx;
    };
    const sprayTex = makeSoftTex('rgba(255,255,255,0.95)', 'rgba(186,230,253,0.6)', 'rgba(14,165,233,0)');
    const emberTex = makeSoftTex('rgba(255,245,180,1)', 'rgba(255,105,20,0.85)', 'rgba(255,40,0,0)');
    const smokeTex = makeSoftTex('rgba(71,85,105,0.75)', 'rgba(51,65,85,0.45)', 'rgba(15,23,42,0)');

    // 7. Hạt bọt trắng xả lũ 3D (mềm mịn chuẩn game)
    const SPRAY_COUNT = 360;
    const sprayPositions = new Float32Array(SPRAY_COUNT * 3);
    const sprayLife = new Float32Array(SPRAY_COUNT);
    const sprayGateIdx = new Uint8Array(SPRAY_COUNT);
    for (let i = 0; i < SPRAY_COUNT; i++) {
      sprayLife[i] = Math.random();
      sprayGateIdx[i] = i % 3;
    }
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPositions, 3));
    const sprayMat = new THREE.PointsMaterial({
      map: sprayTex,
      color: 0xe0f7ff,
      size: 0.34,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    scene.add(new THREE.Points(sprayGeo, sprayMat));

    // 8. Rừng khộp TK-293 mở rộng (480 cây 3D đung đưa theo gió)
    const TREE_COUNT = 480;
    const trunkGeo = new THREE.CylinderGeometry(0.035, 0.055, 0.34, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3321, roughness: 0.9 });
    const crownGeo = new THREE.ConeGeometry(0.24, 0.62, 7);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x196127, roughness: 0.8 });

    const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, TREE_COUNT);
    const crownsInst = new THREE.InstancedMesh(crownGeo, crownMat, TREE_COUNT);
    trunksInst.castShadow = true;
    crownsInst.castShadow = true;
    crownsInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const treeBases: { x: number; y: number; z: number; scale: number; phase: number; fallProgress: number }[] = [];
    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    while (placed < TREE_COUNT) {
      const tx = -15.5 + rand() * 31.0;
      const tz = -15.5 + rand() * 31.0;
      const ty = sampleTerrainHeight(tx, tz);
      const inForestHill = tz > 3.4 && tx > -14.5 && tx < 9.5 && ty > 0.68;
      const inNorthRidge = tz < -5.5 && tx > -2.0 && ty > 0.78;
      if (inForestHill || inNorthRidge) {
        const sc = 0.78 + rand() * 0.65;
        treeBases.push({ x: tx, y: ty, z: tz, scale: sc, phase: rand() * Math.PI * 2, fallProgress: 0 });
        dummy.position.set(tx, ty + 0.16 * sc, tz);
        dummy.scale.setScalar(sc);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.updateMatrix();
        trunksInst.setMatrixAt(placed, dummy.matrix);

        dummy.position.set(tx, ty + 0.52 * sc, tz);
        dummy.updateMatrix();
        crownsInst.setMatrixAt(placed, dummy.matrix);
        placed++;
      }
    }
    scene.add(trunksInst);
    scene.add(crownsInst);

    // Hạt lửa, khói dày & ngọn lửa GLSL tại TK-293
    const tkFireLight = new THREE.PointLight(0xff5a1f, 0, 12, 1.4);
    tkFireLight.position.set(-1.9, 2.3, 7.4);
    scene.add(tkFireLight);

    const tkFireUniforms = { uTime: { value: 0 }, uIntensity: { value: 0 } };
    const tkFireShaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: tkFireUniforms,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.x += sin(uTime * 6.5 + uv.y * 5.0) * 0.16 * uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){
          vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
        }
        void main(){
          if(uIntensity<=0.02) discard;
          float n = noise(vec2(vUv.x*4.5, vUv.y*4.0 - uTime*3.8));
          float shape = (1.0 - vUv.y) * (1.0 - abs(vUv.x - 0.5) * 2.1);
          float fl = smoothstep(0.18, 0.72, shape + n*0.45 - vUv.y*0.2);
          vec3 col = mix(vec3(0.95,0.18,0.02), vec3(1.0,0.75,0.15), fl);
          gl_FragColor = vec4(col*1.7, fl * uIntensity);
        }
      `,
    });
    const tkFireGroup = new THREE.Group();
    tkFireGroup.position.set(-1.9, 1.55, 7.4);
    [0, Math.PI / 2].forEach((ang) => {
      const fp = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.7, 6, 8), tkFireShaderMat);
      fp.position.y = 0.75;
      fp.rotation.y = ang;
      tkFireGroup.add(fp);
    });
    scene.add(tkFireGroup);

    const FIRE_COUNT = 120;
    const firePos = new Float32Array(FIRE_COUNT * 3);
    const fireLife = new Float32Array(FIRE_COUNT);
    for (let i = 0; i < FIRE_COUNT; i++) fireLife[i] = Math.random();
    const fireGeo = new THREE.BufferGeometry();
    fireGeo.setAttribute('position', new THREE.BufferAttribute(firePos, 3));
    const fireMat = new THREE.PointsMaterial({
      map: emberTex,
      size: 0.34,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    scene.add(new THREE.Points(fireGeo, fireMat));

    const SMOKE_COUNT = 80;
    const smokePos = new Float32Array(SMOKE_COUNT * 3);
    const smokeLife = new Float32Array(SMOKE_COUNT);
    for (let i = 0; i < SMOKE_COUNT; i++) smokeLife[i] = Math.random();
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
    const smokeMat = new THREE.PointsMaterial({
      map: smokeTex,
      size: 1.15,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    scene.add(new THREE.Points(smokeGeo, smokeMat));

    // 9. Cụm nhà 3D 9 thôn hạ du + Cầu & Xe chạy trên tuyến QL14C / TL681
    const villageCoords = [
      { x: -1.8, z: -0.7 },
      { x: -3.2, z: -2.0 },
      { x: -4.6, z: -3.1 },
      { x: -5.8, z: -4.2 },
      { x: -7.0, z: -5.4 },
      { x: -8.1, z: -6.3 },
      { x: -8.9, z: -7.2 },
      { x: -6.5, z: -2.5 },
      { x: -4.1, z: -1.1 },
    ];

    const houseWallMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.7,
      emissive: 0xffb347,
      emissiveIntensity: 0,
    });
    const houseRoofSafeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65 });
    const houseRoofFloodMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.85,
      roughness: 0.5,
    });

    const houseGroups: { roof: THREE.Mesh; baseY: number }[] = [];
    villageCoords.forEach((v) => {
      for (let k = 0; k < 3; k++) {
        const hx = v.x + (k - 1) * 0.42;
        const hz = v.z + ((k % 2) - 0.5) * 0.36;
        const hy = sampleTerrainHeight(hx, hz);

        const hg = new THREE.Group();
        hg.position.set(hx, hy, hz);

        const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.24), houseWallMat);
        body.position.y = 0.11;
        body.castShadow = true;
        body.receiveShadow = true;
        hg.add(body);

        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 4), houseRoofSafeMat);
        roof.position.y = 0.29;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        hg.add(roof);

        scene.add(hg);
        houseGroups.push({ roof, baseY: hy });
      }
    });

    // Tuyến đường QL14C & Cầu bắc qua sông Ea Súp (-5.2, -3.5)
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(-5.0, 0.34, -4.1);
    bridgeGroup.rotation.y = -0.78;
    const bridgeDeck = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.08, 3.8),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    bridgeDeck.castShadow = true;
    bridgeGroup.add(bridgeDeck);
    scene.add(bridgeGroup);

    // Xe tuần tra/dân sinh di chuyển trên cầu & đường
    const vehicles: { mesh: THREE.Group; offset: number; speed: number }[] = [];
    for (let i = 0; i < 3; i++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.1, 0.28),
        new THREE.MeshStandardMaterial({ color: i === 0 ? 0xfacc15 : 0x38bdf8, roughness: 0.4 })
      );
      body.position.y = 0.07;
      body.castShadow = true;
      car.add(body);

      const headlight = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.04, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff5b8, emissiveIntensity: 2.0 })
      );
      headlight.position.set(0, 0.06, 0.14);
      car.add(headlight);
      bridgeGroup.add(car);
      vehicles.push({ mesh: car, offset: i * 1.1 - 1.2, speed: 0.55 + i * 0.15 });
    }

    // 10. Trạm IoT 3D + Đĩa Radar xoay + Vòng sóng cảnh báo 3D
    const stationPoints = [
      { x: 6.9, z: 1.2, color: 0x38bdf8 },
      { x: -1.5, z: -1.8, color: 0x22d3ee },
      { x: -3.8, z: -3.5, color: 0x10b981 },
      { x: -1.9, z: 7.4, color: 0xf59e0b },
    ];
    const radarDishes: THREE.Mesh[] = [];
    stationPoints.forEach((st) => {
      const sy = Math.max(0.25, sampleTerrainHeight(st.x, st.z));
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.05, 0.95, 8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.3 })
      );
      mast.position.set(st.x, sy + 0.47, st.z);
      mast.castShadow = true;
      scene.add(mast);

      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 14, 14),
        new THREE.MeshStandardMaterial({
          color: st.color,
          emissive: st.color,
          emissiveIntensity: 2.0,
        })
      );
      orb.position.set(st.x, sy + 0.98, st.z);
      scene.add(orb);

      const dish = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.05, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 })
      );
      dish.position.set(st.x, sy + 0.8, st.z);
      scene.add(dish);
      radarDishes.push(dish);
    });

    // Vòng sóng Radar cảnh báo lan tỏa trên mặt đất/nước
    const alertRingMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const alertRing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.05, 36), alertRingMat);
    alertRing.rotation.x = -Math.PI / 2;
    alertRing.position.set(-4.6, 0.45, -3.1);
    scene.add(alertRing);

    // 11. UAV / Drone Tuần tra 3D bay lượn trên lưu vực
    const uavGroup = new THREE.Group();
    const uavBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.6, roughness: 0.3 })
    );
    uavGroup.add(uavBody);

    const uavLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.5 })
    );
    uavLight.position.y = 0.06;
    uavGroup.add(uavLight);

    const scanCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 2.4, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    scanCone.position.y = -1.25;
    uavGroup.add(scanCone);

    const uavRotors: THREE.Mesh[] = [];
    [
      [-0.2, 0.06, -0.15],
      [0.2, 0.06, -0.15],
      [-0.2, 0.06, 0.15],
      [0.2, 0.06, 0.15],
    ].forEach(([rx, ry, rz]) => {
      const rotor = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.015, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
      );
      rotor.position.set(rx, ry, rz);
      uavGroup.add(rotor);
      uavRotors.push(rotor);
    });
    scene.add(uavGroup);

    // 12. Đám mây 3D & Mưa giông (700 hạt mưa)
    const cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      transparent: true,
      opacity: 0.72,
    });
    const clouds: { mesh: THREE.Group; speed: number; baseX: number }[] = [];
    for (let c = 0; c < 6; c++) {
      const cg = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.65 + p * 0.18, 10, 10), cloudMat);
        puff.position.set((p - 1) * 0.65, (p % 2) * 0.15, (p % 2) * 0.25);
        puff.scale.set(1.3, 0.55, 1.0);
        cg.add(puff);
      }
      const bx = -10 + c * 4.2;
      cg.position.set(bx, 6.2 + (c % 3) * 0.75, -7 + (c % 4) * 4.5);
      cloudGroup.add(cg);
      clouds.push({ mesh: cg, speed: 0.25 + (c % 3) * 0.1, baseX: bx });
    }
    scene.add(cloudGroup);

    const RAIN_COUNT = 700;
    const rainPos = new Float32Array(RAIN_COUNT * 6);
    const rainOffsets: { x: number; y: number; z: number; speed: number }[] = [];
    for (let i = 0; i < RAIN_COUNT; i++) {
      rainOffsets.push({
        x: (Math.random() - 0.5) * 22,
        y: Math.random() * 10,
        z: (Math.random() - 0.5) * 22,
        speed: 9 + Math.random() * 5,
      });
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xa5d8ff,
      transparent: true,
      opacity: 0,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    scene.add(rainLines);

    // =========================================================
    // GAME SINH TỒN 3D: NHÂN VẬT NGƯỜI SINH TỒN (ĐI BỘ & BƠI LỘI)
    // =========================================================
    const playerGroup = new THREE.Group();
    const charBody = new THREE.Group();

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.36, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 })
    );
    torso.position.y = 0.56;
    torso.castShadow = true;
    charBody.add(torso);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 })
    );
    head.position.y = 0.88;
    head.castShadow = true;
    charBody.add(head);

    const rangerHat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.22, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.5 })
    );
    rangerHat.position.y = 0.99;
    charBody.add(rangerHat);

    const backpack = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.26, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
    );
    backpack.position.set(0, 0.56, -0.14);
    charBody.add(backpack);

    const limbMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.09), limbMat);
    leftArm.position.set(-0.2, 0.54, 0);
    charBody.add(leftArm);
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.09), limbMat);
    rightArm.position.set(0.2, 0.54, 0);
    charBody.add(rightArm);

    // Rìu 3D cầm tay phải
    const axeGroup = new THREE.Group();
    axeGroup.position.set(0, -0.14, 0.14);
    const axeHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.36, 6),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
    );
    axeHandle.rotation.x = Math.PI / 2;
    axeGroup.add(axeHandle);
    const axeBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.14, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
    );
    axeBlade.position.set(0, 0.04, 0.16);
    axeGroup.add(axeBlade);
    rightArm.add(axeGroup);

    // Cần câu 3D cầm tay phải
    const rodGroup = new THREE.Group();
    rodGroup.position.set(0, -0.1, 0.12);
    const rodPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.02, 0.95, 6),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
    );
    rodPole.rotation.x = Math.PI / 3;
    rodPole.position.set(0, 0.22, 0.38);
    rodGroup.add(rodPole);
    const bobber = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 })
    );
    bobber.position.set(0, -0.1, 0.78);
    rodGroup.add(bobber);
    rightArm.add(rodGroup);

    // Huy hiệu Balo đựng Cá 3D trên lưng
    const fishPackBadge = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.8 })
    );
    fishPackBadge.position.set(0, 0.06, -0.08);
    backpack.add(fishPackBadge);
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), limbMat);
    leftLeg.position.set(-0.08, 0.2, 0);
    charBody.add(leftLeg);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.1), limbMat);
    rightLeg.position.set(0.08, 0.2, 0);
    charBody.add(rightLeg);

    playerGroup.add(charBody);

    const pBeacon = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.42, 24),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    pBeacon.rotation.x = -Math.PI / 2;
    pBeacon.position.y = 0.08;
    playerGroup.add(pBeacon);
    scene.add(playerGroup);

    // Cá 3D bay vọt lên không trung khi câu cá thành công
    const fishJumpGroup = new THREE.Group();
    const fishBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45, roughness: 0.25 })
    );
    fishBody.scale.set(0.75, 0.9, 1.9);
    fishJumpGroup.add(fishBody);
    const fishTail = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.16, 4),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 })
    );
    fishTail.rotation.x = Math.PI / 2;
    fishTail.position.z = -0.22;
    fishJumpGroup.add(fishTail);
    fishJumpGroup.visible = false;
    scene.add(fishJumpGroup);

    const checkpointMeshes: {
      id: string;
      crystal: THREE.Mesh;
      ring: THREE.Mesh;
      pillar: THREE.Mesh;
      cp: GameCheckpoint;
    }[] = [];

    EXPLORATION_CHECKPOINTS.forEach((cp) => {
      const cy = Math.max(0.25, sampleTerrainHeight(cp.x, cp.z));
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 2.0 })
      );
      crystal.position.set(cp.x, cy + 0.9, cp.z);
      scene.add(crystal);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 0.85, 28),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cp.x, cy + 0.12, cp.z);
      scene.add(ring);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.35, 3.2, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
      );
      pillar.position.set(cp.x, cy + 1.6, cp.z);
      scene.add(pillar);

      checkpointMeshes.push({ id: cp.id, crystal, ring, pillar, cp });
    });

    // 8 Hòm Tiếp Tế Sinh Tồn (Medkit +HP & Pin Năng Lượng +Energy/PTS) + 2 Khu Sơ Tán An Toàn
    const supplyCoords: { x: number; z: number; kind: 'MED' | 'ENERGY' }[] = [
      { x: 4.5, z: -4.2, kind: 'MED' },
      { x: -4.8, z: 3.5, kind: 'ENERGY' },
      { x: -9.5, z: -9.2, kind: 'MED' },
      { x: 10.5, z: 7.8, kind: 'ENERGY' },
      { x: 11.2, z: -7.5, kind: 'MED' },
      { x: -11.5, z: 8.8, kind: 'ENERGY' },
      { x: 1.8, z: 11.5, kind: 'MED' },
      { x: -12.0, z: -1.5, kind: 'ENERGY' },
    ];
    const supplyCrates = supplyCoords.map((sc) => {
      const sy = Math.max(0.25, sampleTerrainHeight(sc.x, sc.z));
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.45, 0.45),
        new THREE.MeshStandardMaterial({
          color: sc.kind === 'MED' ? 0x10b981 : 0x38bdf8,
          emissive: sc.kind === 'MED' ? 0x10b981 : 0x0ea5e9,
          emissiveIntensity: 1.5,
        })
      );
      mesh.position.set(sc.x, sy + 0.45, sc.z);
      scene.add(mesh);
      return { mesh, x: sc.x, z: sc.z, kind: sc.kind, respawnAt: 0 };
    });

    const safeZones = [
      { x: -12.2, z: 11.2 },
      { x: 12.2, z: -11.2 },
    ];
    const safeZoneMeshes = safeZones.map((sz) => {
      const sy = Math.max(0.4, sampleTerrainHeight(sz.x, sz.z));
      const shelterGroup = new THREE.Group();
      shelterGroup.position.set(sz.x, sy, sz.z);

      // Vòng an toàn phát sáng
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.25, 1.5, 32),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.1;
      shelterGroup.add(ring);

      // Nhà Trú Ẩn Trên Đồi Cao (cột sàn + mái xanh phát sáng)
      const stilts = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.45, 0.95),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 })
      );
      stilts.position.y = 0.22;
      shelterGroup.add(stilts);

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.65, 1.05),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 })
      );
      cabin.position.y = 0.72;
      cabin.castShadow = true;
      shelterGroup.add(cabin);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(0.92, 0.55, 4),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0ea5e9, emissiveIntensity: 0.55 })
      );
      roof.position.y = 1.32;
      roof.rotation.y = Math.PI / 4;
      shelterGroup.add(roof);

      scene.add(shelterGroup);
      return { dome: shelterGroup, x: sz.x, z: sz.z };
    });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1000;
      const h = container.clientHeight || 620;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // 13. Vòng lặp Render 60fps
    let rafId = 0;
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    let nextLightning = 3.0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();
      const s = simStateRef.current;

      const isStorm =
        s.weatherMode === 'STORM' || (s.weatherMode === 'AUTO' && s.dischargeQ >= 350);

      // Thời gian trong ngày + bão
      skyUniforms.uStorm.value += ((isStorm ? 1 : 0) - skyUniforms.uStorm.value) * 0.05;
      if (s.timeOfDay === 'DAY') {
        skyUniforms.uTopColor.value.setHex(isStorm ? 0x1e293b : 0x1e64b8);
        skyUniforms.uHorizonColor.value.setHex(isStorm ? 0x475569 : 0x88c5ee);
        skyUniforms.uSunDir.value.set(0.55, 0.62, -0.35).normalize();
        skyUniforms.uSunColor.value.setHex(0xfff1c9);
        sunLight.position.set(18, 22, -12);
        sunLight.color.setHex(isStorm ? 0xcbd5e1 : 0xfff5de);
        sunLight.intensity = isStorm ? 1.15 : 2.25;
        hemiLight.intensity = isStorm ? 0.55 : 0.85;
        (scene.fog as THREE.FogExp2).color.setHex(isStorm ? 0x334155 : 0x82bde4);
        houseWallMat.emissiveIntensity = isStorm ? 0.35 : 0.0;
        cloudMat.color.setHex(isStorm ? 0x475569 : 0xffffff);
      } else if (s.timeOfDay === 'SUNSET') {
        skyUniforms.uTopColor.value.setHex(0x2d2459);
        skyUniforms.uHorizonColor.value.setHex(0xf97316);
        skyUniforms.uSunDir.value.set(0.75, 0.18, -0.45).normalize();
        skyUniforms.uSunColor.value.setHex(0xff9e44);
        sunLight.position.set(22, 7, -14);
        sunLight.color.setHex(0xff9e44);
        sunLight.intensity = 2.05;
        hemiLight.intensity = 0.55;
        (scene.fog as THREE.FogExp2).color.setHex(0xc96a38);
        houseWallMat.emissiveIntensity = 0.65;
        cloudMat.color.setHex(0xfdba74);
      } else {
        skyUniforms.uTopColor.value.setHex(0x040814);
        skyUniforms.uHorizonColor.value.setHex(0x0f1f3d);
        skyUniforms.uSunDir.value.set(-0.4, 0.68, 0.35).normalize();
        skyUniforms.uSunColor.value.setHex(0x9ec5ff);
        sunLight.position.set(-14, 20, 12);
        sunLight.color.setHex(0x88b4ff);
        sunLight.intensity = 0.72;
        hemiLight.intensity = 0.28;
        (scene.fog as THREE.FogExp2).color.setHex(0x0a162b);
        houseWallMat.emissiveIntensity = 1.25;
        cloudMat.color.setHex(0x1e293b);
      }

      // Sấm chớp khi bão lớn
      if (isStorm && (s.dischargeQ >= 600 || s.weatherMode === 'STORM')) {
        if (t > nextLightning) {
          lightningLight.intensity = 12.0;
          nextLightning = t + 2.5 + Math.random() * 4.5;
        }
      }
      lightningLight.intensity *= 0.84;

      skyUniforms.uTime.value = t;
      waterUniforms.uTime.value = t;
      waterUniforms.uSunDir.value.copy(skyUniforms.uSunDir.value);

      // Camera Fly-to
      if (cameraFlyRef.current.active) {
        camera.position.lerp(cameraFlyRef.current.targetPos, 0.08);
        controls.target.lerp(cameraFlyRef.current.targetLook, 0.08);
        if (
          camera.position.distanceTo(cameraFlyRef.current.targetPos) < 0.08 &&
          controls.target.distanceTo(cameraFlyRef.current.targetLook) < 0.08
        ) {
          cameraFlyRef.current.active = false;
        }
      }
      controls.autoRotate = s.autoRotate;
      controls.autoRotateSpeed = 1.1;
      controls.update();

      // Thủy văn Hồ Thượng & Hạ du
      const zNorm = Math.max(0, Math.min(1, (s.hoThuongZ - 205.4) / (219.8 - 205.4)));
      const qNorm = Math.min(1, s.dischargeQ / 1628);
      const isFlood = s.dischargeQ >= 100;

      const upperY = -0.15 + zNorm * 1.05;
      upperWaterMesh.position.y = upperY;

      const lowerY = -0.25 + qNorm * 0.68 + (isFlood ? 0.14 : 0);
      lowerWaterMesh.position.y = lowerY;

      if (s.dischargeQ >= 600) {
        lowerWaterMat.uniforms.uDeepColor.value.setHex(0x7c4a1e);
        lowerWaterMat.uniforms.uShallowColor.value.setHex(0xd97706);
      } else if (s.dischargeQ >= 100) {
        lowerWaterMat.uniforms.uDeepColor.value.setHex(0x0e5a6f);
        lowerWaterMat.uniforms.uShallowColor.value.setHex(0xca8a04);
      } else {
        lowerWaterMat.uniforms.uDeepColor.value.setHex(0x064e6e);
        lowerWaterMat.uniforms.uShallowColor.value.setHex(0x18a2c8);
      }

      // 3 cửa van đập
      const gatesOpen = s.dischargeQ >= 600 ? 3 : s.dischargeQ >= 350 ? 2 : s.dischargeQ >= 20 ? 1 : 0;
      gateMeshes.forEach((gm, idx) => {
        const targetGateY = idx < gatesOpen ? 0.92 : 0.44;
        gm.position.y += (targetGateY - gm.position.y) * 0.12;
      });

      if (s.dischargeQ >= 600) {
        const blink = 0.6 + Math.sin(t * 9) * 0.4;
        damBeaconMat.color.setHex(0xef4444);
        damBeaconMat.emissive.setHex(0xef4444);
        damBeaconMat.emissiveIntensity = 2.0 + blink * 2.5;
      } else if (s.dischargeQ >= 100) {
        damBeaconMat.color.setHex(0xf59e0b);
        damBeaconMat.emissive.setHex(0xf59e0b);
        damBeaconMat.emissiveIntensity = 2.0;
      } else {
        damBeaconMat.color.setHex(0x22c55e);
        damBeaconMat.emissive.setHex(0x22c55e);
        damBeaconMat.emissiveIntensity = 1.6;
      }

      // Hạt bọt nước xả lũ
      const sprayAttr = sprayGeo.attributes.position as THREE.BufferAttribute;
      if (gatesOpen > 0 && s.dischargeQ > 0) {
        sprayMat.opacity = Math.min(0.92, 0.35 + qNorm * 0.65);
        for (let i = 0; i < SPRAY_COUNT; i++) {
          const gIdx = sprayGateIdx[i];
          if (gIdx >= gatesOpen) {
            sprayAttr.setXYZ(i, 0, -50, 0);
            continue;
          }
          sprayLife[i] += dt * (1.2 + qNorm * 2.2);
          if (sprayLife[i] >= 1) sprayLife[i] = 0;
          const p = sprayLife[i];
          const gx = 2.05 - p * (1.6 + qNorm * 1.4);
          const gy = 0.68 - p * p * 0.78 + Math.sin(p * 12 + i) * 0.05;
          const gz = 0.4 + gateOffsets[gIdx] + Math.sin(i * 1.7) * (0.14 + p * 0.32);
          sprayAttr.setXYZ(i, gx, Math.max(lowerY + 0.04, gy), gz);
        }
      } else {
        sprayMat.opacity = 0;
      }
      sprayAttr.needsUpdate = true;

      // Cây rừng TK-293 đung đưa nhẹ theo gió & ngả xuống đất khi bị chặt
      if (playerStateRef.current.chopRequested) {
        playerStateRef.current.chopRequested = false;
        let bestIdx = -1;
        let bestDist = Infinity;
        for (let i = 0; i < treeBases.length; i++) {
          if (treeBases[i].fallProgress > 0) continue;
          const d = Math.hypot(playerStateRef.current.x - treeBases[i].x, playerStateRef.current.z - treeBases[i].z);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        if (bestIdx >= 0) treeBases[bestIdx].fallProgress = 0.01;
      }

      let trunksDirty = false;
      for (let i = 0; i < treeBases.length; i++) {
        const tb = treeBases[i];
        if (tb.fallProgress > 0) {
          if (tb.fallProgress < 1) {
            tb.fallProgress = Math.min(1, tb.fallProgress + dt * 1.45);
          }
          const ang = tb.fallProgress * (Math.PI / 2);
          const trunkH = 0.16 * tb.scale;
          dummy.position.set(tb.x + Math.sin(ang) * trunkH, tb.y + Math.cos(ang) * trunkH, tb.z);
          dummy.scale.setScalar(tb.scale);
          dummy.rotation.set(0, 0, -ang);
          dummy.updateMatrix();
          trunksInst.setMatrixAt(i, dummy.matrix);

          const crownH = 0.52 * tb.scale;
          dummy.position.set(tb.x + Math.sin(ang) * crownH, tb.y + Math.cos(ang) * crownH, tb.z);
          dummy.rotation.set(0, tb.phase, -ang);
          dummy.updateMatrix();
          crownsInst.setMatrixAt(i, dummy.matrix);
          trunksDirty = true;
        } else if (i % 2 === 0) {
          const sway = Math.sin(t * 1.8 + tb.phase) * 0.055;
          dummy.position.set(tb.x, tb.y + 0.52 * tb.scale, tb.z);
          dummy.scale.setScalar(tb.scale);
          dummy.rotation.set(sway, tb.phase, sway * 0.7);
          dummy.updateMatrix();
          crownsInst.setMatrixAt(i, dummy.matrix);
        }
      }
      if (trunksDirty) trunksInst.instanceMatrix.needsUpdate = true;
      crownsInst.instanceMatrix.needsUpdate = true;

      // Nhà hạ du & xe cộ qua cầu
      houseGroups.forEach((hg) => {
        const flooded = lowerY > hg.baseY + 0.02;
        hg.roof.material = flooded ? houseRoofFloodMat : houseRoofSafeMat;
      });
      const bridgeFlooded = lowerY > 0.33;
      if (!bridgeFlooded) {
        vehicles.forEach((v, idx) => {
          const dir = idx % 2 === 0 ? 1 : -1;
          let zPos = ((v.offset + t * v.speed * dir + 1.8) % 3.6) - 1.8;
          if (zPos < -1.8) zPos += 3.6;
          v.mesh.position.set(dir > 0 ? 0.1 : -0.1, 0.04, zPos);
          v.mesh.rotation.y = dir > 0 ? 0 : Math.PI;
        });
      }

      // Đĩa radar IoT quay & Vòng sóng cảnh báo
      radarDishes.forEach((d, idx) => {
        d.rotation.y = t * (1.2 + idx * 0.25);
      });
      if (isFlood) {
        const ringPhase = (t * 0.85) % 1;
        alertRing.position.y = Math.max(0.2, lowerY + 0.05);
        alertRing.scale.setScalar(0.6 + ringPhase * 4.2);
        alertRingMat.color.setHex(s.dischargeQ >= 600 ? 0xef4444 : 0xf59e0b);
        alertRingMat.opacity = (1 - ringPhase) * 0.72;
      } else {
        alertRingMat.opacity = 0;
      }

      // UAV Tuần tra bay theo quỹ đạo số 8 giữa TK-293 -> Đập chính -> Hạ du
      uavGroup.position.set(
        Math.sin(t * 0.38) * 5.2,
        3.6 + Math.sin(t * 1.4) * 0.25,
        1.5 + Math.sin(t * 0.76) * 4.2
      );
      uavGroup.rotation.y = Math.atan2(
        Math.cos(t * 0.38) * 5.2 * 0.38,
        Math.cos(t * 0.76) * 4.2 * 0.76
      );
      uavRotors.forEach((r) => {
        r.rotation.y += 0.65;
      });

      // Mây trôi & Mưa 3D
      clouds.forEach((c) => {
        c.mesh.position.x = ((c.baseX + t * c.speed + 12) % 24) - 12;
      });

      if (isStorm) {
        rainMat.opacity = 0.45;
        const rAttr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < RAIN_COUNT; i++) {
          const ro = rainOffsets[i];
          ro.y -= ro.speed * dt;
          if (ro.y < 0) ro.y = 10;
          rAttr.setXYZ(i * 2, ro.x, ro.y, ro.z);
          rAttr.setXYZ(i * 2 + 1, ro.x - 0.1, ro.y - 0.38, ro.z);
        }
        rAttr.needsUpdate = true;
      } else {
        rainMat.opacity = 0;
      }

      // Ngọn lửa GLSL, tàn lửa & khói dày TK-293
      const fireRisk = s.tk293Temp >= 36 || s.tk293Smoke >= 25;
      const isHotFire = s.tk293Temp >= 45 || s.tk293Smoke >= 50;
      tkFireUniforms.uTime.value = t;
      tkFireUniforms.uIntensity.value += ((isHotFire ? 1.0 : fireRisk ? 0.55 : 0.0) - tkFireUniforms.uIntensity.value) * 0.08;
      tkFireLight.intensity = fireRisk ? (isHotFire ? 12 : 5) + Math.sin(t * 16) * 2.5 : 0;
      fireMat.opacity = fireRisk ? 0.92 : 0;
      smokeMat.opacity = fireRisk ? (isHotFire ? 0.78 : 0.45) : 0;
      if (fireRisk) {
        const fAttr = fireGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < FIRE_COUNT; i++) {
          fireLife[i] += dt * 0.75;
          if (fireLife[i] >= 1) fireLife[i] = 0;
          const p = fireLife[i];
          const fx = -1.9 + Math.sin(i * 2.1 + t * 2.5) * (0.25 + p * 0.85);
          const fz = 7.4 + Math.cos(i * 1.7 + t * 2.2) * (0.25 + p * 0.75);
          const fy = 1.65 + p * (isHotFire ? 3.2 : 1.9);
          fAttr.setXYZ(i, fx, fy, fz);
        }
        fAttr.needsUpdate = true;

        const sAttr = smokeGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < SMOKE_COUNT; i++) {
          smokeLife[i] += dt * 0.35;
          if (smokeLife[i] >= 1) smokeLife[i] = 0;
          const p = smokeLife[i];
          sAttr.setXYZ(
            i,
            -1.9 + p * 0.8 + Math.sin(i + t) * (0.25 + p * 0.6),
            2.2 + p * 4.2,
            7.4 + Math.cos(i * 1.3 + t) * (0.25 + p * 0.5)
          );
        }
        sAttr.needsUpdate = true;
      }

      // Render qua EffectComposer (UnrealBloom)
      // Cập nhật Nhân vật & Cơ chế Game Sinh Tồn 3D
      const inGame = gameModeRef.current;
      playerGroup.visible = inGame;
      supplyCrates.forEach((sc) => {
        sc.mesh.visible = inGame && t >= sc.respawnAt;
        sc.mesh.rotation.y = t * 1.8;
      });
      safeZoneMeshes.forEach((sz) => {
        sz.dome.visible = inGame;
      });
      checkpointMeshes.forEach((cm) => {
        cm.crystal.visible = inGame;
        cm.ring.visible = inGame;
        cm.pillar.visible = inGame;
        const done = discoveredRef.current.includes(cm.id);
        const col = done ? 0x10b981 : 0xf59e0b;
        (cm.crystal.material as THREE.MeshStandardMaterial).color.setHex(col);
        (cm.crystal.material as THREE.MeshStandardMaterial).emissive.setHex(col);
        (cm.ring.material as THREE.MeshBasicMaterial).color.setHex(col);
        (cm.pillar.material as THREE.MeshBasicMaterial).color.setHex(col);
        cm.crystal.rotation.y = t * 2.2;
        cm.crystal.position.y = Math.max(0.25, sampleTerrainHeight(cm.cp.x, cm.cp.z)) + 0.9 + Math.sin(t * 3) * 0.12;
      });

      if (inGame && !playerStateRef.current.dead) {
        const keys = keysPressedRef.current;
        let moveF = 0;
        let turn = 0;
        if (keys['w'] || keys['arrowup']) moveF += 1;
        if (keys['s'] || keys['arrowdown']) moveF -= 1;
        if (keys['a'] || keys['arrowleft']) turn += 1;
        if (keys['d'] || keys['arrowright']) turn -= 1;

        const ps = playerStateRef.current;
        const boost = keys['shift'] && ps.energy > 5 && moveF !== 0;
        ps.yaw += turn * dt * 2.5;
        const speedBonus = 1 + Math.min(0.4, (ps.level - 1) * 0.06);
        const speed = (boost ? 8.2 : 5.2) * speedBonus;
        ps.x = Math.max(-16.0, Math.min(16.0, ps.x + Math.sin(ps.yaw) * moveF * speed * dt));
        ps.z = Math.max(-16.0, Math.min(16.0, ps.z + Math.cos(ps.yaw) * moveF * speed * dt));

        const groundY = sampleTerrainHeight(ps.x, ps.z);
        const waterLevel = ps.x > 2.55 ? upperY : lowerY;
        const isSwimming = waterLevel > groundY + 0.14;
        const inDeepFlood = waterLevel > groundY + 0.36;

        // Dòng nước lũ mạnh cuốn trôi người chơi về hạ du (Tây-Bắc)
        if (isSwimming && s.dischargeQ >= 100) {
          const drift = Math.min(2.6, 0.6 + (s.dischargeQ / 600) * 1.6);
          ps.x = Math.max(-16.0, ps.x - drift * 0.72 * dt);
          ps.z = Math.max(-16.0, ps.z - drift * 0.58 * dt);
        }

        const py = isSwimming ? waterLevel - 0.18 + Math.sin(t * 5) * 0.04 : groundY;
        playerGroup.position.set(ps.x, py, ps.z);
        playerGroup.rotation.y = ps.yaw;

        // Hoạt ảnh Đi bộ vs Bơi lội + Vung Rìu 3D / Quăng Cần Câu 3D + Cá 3D bay lên
        if (ps.axeTimer > 0) ps.axeTimer = Math.max(0, ps.axeTimer - dt);
        if (ps.fishTimer > 0) {
          ps.fishTimer = Math.max(0, ps.fishTimer - dt);
          const p = 1 - ps.fishTimer / 1.1;
          const distAhead = (1 - p) * 1.35 - p * 0.15;
          const fx = ps.x + Math.sin(ps.yaw) * distAhead;
          const fz = ps.z + Math.cos(ps.yaw) * distAhead;
          const fy = py + 0.15 + Math.sin(p * Math.PI) * 1.65;
          fishJumpGroup.visible = ps.fishTimer > 0;
          fishJumpGroup.position.set(fx, fy, fz);
          fishJumpGroup.rotation.set(Math.cos(p * Math.PI) * 0.9, ps.yaw + t * 5, Math.sin(t * 18) * 0.25);
        } else {
          fishJumpGroup.visible = false;
        }

        if (isSwimming) {
          charBody.rotation.x = 1.15;
          charBody.position.y = 0.25;
          leftArm.rotation.x = Math.sin(t * 9) * 1.2;
          rightArm.rotation.x = -Math.sin(t * 9) * 1.2;
          leftLeg.rotation.x = -Math.sin(t * 9) * 0.7;
          rightLeg.rotation.x = Math.sin(t * 9) * 0.7;
        } else {
          charBody.rotation.x = 0;
          charBody.position.y = 0;
          const walkAmp = moveF !== 0 ? Math.sin(t * (boost ? 14 : 9)) * 0.75 : 0;
          leftArm.rotation.x = walkAmp;
          rightArm.rotation.x =
            ps.axeTimer > 0
              ? -1.4 + Math.sin(ps.axeTimer * 22) * 1.1
              : ps.fishTimer > 0
              ? -0.9 + Math.sin(ps.fishTimer * 8) * 0.25
              : -walkAmp;
          leftLeg.rotation.x = -walkAmp;
          rightLeg.rotation.x = walkAmp;
        }

        // Kiểm tra gần cây, gần nước, trong nhà trú ẩn
        const nearTree = treeBases.some((tb) => Math.hypot(ps.x - tb.x, ps.z - tb.z) < 1.35);
        const nearWater = isSwimming || waterLevel > groundY - 0.25;
        const inSafeZone = safeZones.some((sz) => Math.hypot(ps.x - sz.x, ps.z - sz.z) < 1.85);
        ps.nearTree = nearTree;
        ps.nearWater = nearWater;
        ps.inSafe = inSafeZone;

        axeGroup.visible =
          !isSwimming &&
          (equippedToolRef.current === 'AXE' ||
            ps.axeTimer > 0 ||
            (equippedToolRef.current === 'NONE' && nearTree));
        rodGroup.visible =
          !isSwimming &&
          (equippedToolRef.current === 'ROD' ||
            ps.fishTimer > 0 ||
            (equippedToolRef.current === 'NONE' && nearWater && !nearTree && ps.axeTimer <= 0));
        fishPackBadge.visible = ps.fishCount > 0;

        // Sinh tồn: Năng lượng, Nguy hiểm lũ/cháy, Khu trú ẩn (Mất năng lượng nếu có thiên tai mà chưa vào nơi trú ẩn!)
        const maxHp = getMaxHp(ps.level);
        const maxEnergy = getMaxEnergy(ps.level);
        ps.time += dt;
        const disasterActive = isFlood || fireRisk;
        grantSurvivalXp(dt * (disasterActive ? 4.0 : 2.0));
        if (inSafeZone) {
          ps.hp = Math.min(maxHp, ps.hp + dt * 12);
          ps.energy = Math.min(maxEnergy, ps.energy + dt * 4.5);
        } else if (disasterActive) {
          const extraMoveDrain = boost ? 1.5 : isSwimming ? 0.8 : 0;
          ps.energy = Math.max(0, ps.energy - dt * (6.5 + extraMoveDrain));
        } else {
          // Không có thiên tai: năng lượng tụt chậm ơi là chậm khi vận động
          if (boost || isSwimming) ps.energy = Math.max(0, ps.energy - dt * (boost ? 0.45 : 0.25));
          else if (moveF !== 0) ps.energy = Math.max(0, ps.energy - dt * 0.12);
          else ps.energy = Math.min(maxEnergy, ps.energy + dt * 0.6);
        }

        let warn = '';
        const nearFire = fireRisk && Math.hypot(ps.x + 1.9, ps.z - 7.4) < 2.6;

        if (ps.woodCount > 5) {
          warn = '🚨 BÁO ĐỘNG PHÁ RỪNG! ĐÃ CHẶT QUÁ 5 CÂY — NGỪNG CHẶT NGAY!';
        } else if (nearFire) {
          ps.hp = Math.max(0, ps.hp - dt * 16);
          warn = '🔥 CHÁY VÀO NGƯỜI! MẤT MÁU NHANH — RỜI KHỎI NGAY!';
        } else if (isSwimming && s.dischargeQ >= 100) {
          if (inDeepFlood) ps.hp = Math.max(0, ps.hp - dt * 7);
          warn = '🌊 NƯỚC LŨ MẠNH ĐANG CUỐN TRÔI! BƠI LÊN NƠI TRÚ ẨN ĐỒI CAO!';
        } else if (inSafeZone) {
          warn = '🏠 NHÀ TRÚ ẨN AN TOÀN: Hồi Máu/Năng lượng & Học Sơ Cứu!';
        } else if (disasterActive) {
          warn = '⚠️ ĐANG CÓ THIÊN TAI! CHẠY VÀO NHÀ TRÚ ẨN ĐỂ KHÔNG BỊ TRỪ NĂNG LƯỢNG!';
        } else if (isSwimming) {
          warn = '🏊 Đang bơi dưới nước (Giữ W/A/S/D để bơi)';
        }

        // Nhặt Hòm Tiếp Tế
        supplyCrates.forEach((sc) => {
          if (t >= sc.respawnAt && Math.hypot(ps.x - sc.x, ps.z - sc.z) < 1.15) {
            sc.respawnAt = t + 10;
            if (sc.kind === 'MED') ps.hp = Math.min(maxHp, ps.hp + 30);
            else ps.energy = Math.min(maxEnergy, ps.energy + 35);
            ps.score += 150;
            grantSurvivalXp(20);
          }
        });

        // Camera góc nhìn thứ 3 bám theo nhân vật
        const camBack = 5.8;
        const camHeight = 3.9;
        const targetCamPos = new THREE.Vector3(
          ps.x - Math.sin(ps.yaw) * camBack,
          py + camHeight,
          ps.z - Math.cos(ps.yaw) * camBack
        );
        camera.position.lerp(targetCamPos, 0.12);
        controls.target.lerp(new THREE.Vector3(ps.x, py + 0.6, ps.z), 0.16);
        controls.update();

        // Kiểm tra chạm Checkpoint
        checkpointMeshes.forEach((cm) => {
          const dist = Math.hypot(ps.x - cm.cp.x, ps.z - cm.cp.z);
          if (dist < 1.45 && !discoveredRef.current.includes(cm.id)) {
            discoveredRef.current = [...discoveredRef.current, cm.id];
            ps.score += 200;
            grantSurvivalXp(45);
            setDiscoveredIds(discoveredRef.current);
            setActiveDiscovery(cm.cp);
          }
        });

        if (ps.hp <= 0 || ps.energy <= 0) {
          // Hết năng lượng hoặc máu -> Tự động hồi sinh tại Nhà Trú Ẩn An Toàn!
          ps.x = -12.2;
          ps.z = 11.2;
          ps.hp = maxHp;
          ps.energy = maxEnergy;
          ps.dead = false;
          setGameOver(false);
          showToastMsg('💫 Hết năng lượng/máu! Nhân vật đã hồi sinh tại Nhà Trú Ẩn!');
        }
        setHp(Math.round(ps.hp));
        setEnergy(Math.round(ps.energy));
        setScore(ps.score);
        setPlayerLevel(ps.level);
        setPlayerXp(Math.floor(ps.xp));
        setXpToNext(ps.xpToNext);
        setSurvivalSec(Math.floor(ps.time));
        setHazardMsg(warn);
        setNearAction({ tree: nearTree, water: nearWater, safe: inSafeZone, swimming: isSwimming });
      }

      composer.render();

      // Chiếu tọa độ 3D -> 2D cho nhãn HUD
      const cw = container.clientWidth || width;
      const ch = container.clientHeight || height;
      const labels: HudLabelItem[] = [
        {
          id: 'hoThuong',
          title: 'Hồ Ea Súp Thượng',
          subtitle: `${s.hoThuongZ.toFixed(2)} m`,
          worldPos: new THREE.Vector3(7.0, upperY + 0.9, 1.2),
        },
        {
          id: 'dam',
          title: `Đập chính (${gatesOpen}/3 cửa)`,
          subtitle: `${s.dischargeQ.toLocaleString('vi-VN')} m³/s`,
          worldPos: new THREE.Vector3(2.55, 2.05, 0.4),
        },
        {
          id: 'hoHa',
          title: 'Hồ Ea Súp Hạ',
          subtitle: `${s.hoHaZ.toFixed(2)} m · Cấm lồng bè`,
          worldPos: new THREE.Vector3(-1.5, lowerY + 0.9, -1.8),
        },
        {
          id: 'tk293',
          title: 'Rừng TK-293',
          subtitle: `${s.tk293Temp.toFixed(1)}°C · ${s.tk293Smoke} ppm`,
          worldPos: new THREE.Vector3(-1.9, 2.5, 7.4),
        },
        {
          id: 'downstream',
          title: 'Hạ du 9 Thôn',
          subtitle: s.floodTotalHa > 0 ? `${s.affectedHouseholds} hộ ảnh hưởng` : 'An toàn',
          worldPos: new THREE.Vector3(-6.8, lowerY + 1.0, -5.2),
        },
      ];

      labels.forEach((lbl) => {
        const el = labelRefs.current[lbl.id];
        if (!el) return;
        projVec.copy(lbl.worldPos).project(camera);
        if (projVec.z > 1) {
          el.style.opacity = '0';
          return;
        }
        const sx = (projVec.x * 0.5 + 0.5) * cw;
        const sy = (-projVec.y * 0.5 + 0.5) * ch;
        el.style.transform = `translate(-50%, -100%) translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
        el.style.opacity = '1';
      });
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      controls.removeEventListener('start', cancelFly);
      controls.dispose();
      composer.dispose();
      terrainGeo.dispose();
      terrainMat.dispose();
      skirtGeo.dispose();
      skirtMat.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      upperWaterGeo.dispose();
      upperWaterMat.dispose();
      lowerWaterGeo.dispose();
      lowerWaterMat.dispose();
      sprayGeo.dispose();
      sprayMat.dispose();
      fireGeo.dispose();
      fireMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const activeZ = gameMode ? gameEnv.z : iotData.hoThuong.elevation;
  const activeQ = gameMode ? gameEnv.q : iotData.hoThuong.discharge;
  const activeTemp = gameMode ? gameEnv.temp : iotData.tk293.temperature;
  const activeSmoke = gameMode ? gameEnv.smoke : iotData.tk293.smokeCo;

  const isAlert = activeQ >= 100;
  const isEmergency = activeQ >= 600;
  const openGates =
    activeQ >= 600 ? 3 : activeQ >= 350 ? 2 : activeQ >= 20 ? 1 : 0;
  const fireRisk = activeTemp >= 36 || activeSmoke >= 25;

  return (
    <div className="fixed inset-0 z-[2000] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-6xl bg-slate-900 border border-cyan-500/35 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        {/* Header VIP UnrealBloom */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-slate-950 via-blue-950 to-slate-900 border-b border-cyan-500/25">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/30">
              <Box className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-white font-bold text-sm sm:text-base flex items-center gap-2">
                SA BÀN 3D WEBGL THỦY VĂN & ĐỊA HÌNH EA SÚP
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 font-semibold inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Unreal Bloom VIP
                </span>
              </h2>
              <p className="text-[11px] text-slate-300">
                HDR Bloom • UAV tuần tra • Mưa giông & sấm chớp • Cầu & xe cộ • Nước GLSL • 3 cửa van đập
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Nút bật/tắt Trò chơi Khám phá 3D */}
            <button
              onClick={() => {
                setGameMode((v) => !v);
                setAutoRotate(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                gameMode
                  ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30'
                  : 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:brightness-110'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
              <span>{gameMode ? 'Đang chơi Sinh Tồn 3D' : 'Chơi Sinh Tồn 3D'}</span>
            </button>

            {/* Thời gian trong ngày */}
            <div className="flex items-center bg-slate-800/90 border border-slate-700 rounded-lg p-0.5">
              <button
                onClick={() => setTimeOfDay('DAY')}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition ${
                  timeOfDay === 'DAY' ? 'bg-sky-500 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sun className="w-3.5 h-3.5" /> Ngày
              </button>
              <button
                onClick={() => setTimeOfDay('SUNSET')}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition ${
                  timeOfDay === 'SUNSET'
                    ? 'bg-orange-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sunset className="w-3.5 h-3.5" /> Chiều
              </button>
              <button
                onClick={() => setTimeOfDay('NIGHT')}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition ${
                  timeOfDay === 'NIGHT'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Moon className="w-3.5 h-3.5" /> Đêm
              </button>
            </div>

            {/* Thời tiết Mưa bão */}
            <button
              onClick={() =>
                setWeatherMode((w) => (w === 'AUTO' ? 'STORM' : w === 'STORM' ? 'CLEAR' : 'AUTO'))
              }
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition border ${
                weatherMode === 'STORM'
                  ? 'bg-sky-600 text-white border-sky-400'
                  : weatherMode === 'CLEAR'
                  ? 'bg-amber-600/80 text-white border-amber-400'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
              title="Đổi thời tiết"
            >
              <CloudRain className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {weatherMode === 'AUTO'
                  ? 'Thời tiết: Tự động'
                  : weatherMode === 'STORM'
                  ? 'Mưa giông'
                  : 'Nắng ráo'}
              </span>
            </button>
            <button
              onClick={() => applyCameraPreset('ALL')}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
              title="Đặt lại góc nhìn"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-red-600/85 hover:bg-red-600 text-white"
              title="Đóng mô hình 3D"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Viewport WebGL 3D */}
        <div className="relative flex-1 min-h-[380px] sm:min-h-[490px] bg-slate-950 overflow-hidden select-none">
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

          {/* Các nhãn 3D-to-2D sắc nét */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {[
              {
                id: 'hoThuong',
                title: 'Hồ Ea Súp Thượng',
                sub: `${activeZ.toFixed(2)} m`,
                cls: isEmergency
                  ? 'border-red-400/70 bg-red-950/85 text-red-100'
                  : isAlert
                  ? 'border-amber-400/70 bg-amber-950/85 text-amber-100'
                  : 'border-cyan-400/70 bg-slate-900/85 text-cyan-100',
              },
              {
                id: 'dam',
                title: `Đập chính (${openGates}/3 cửa)`,
                sub: `${activeQ.toLocaleString('vi-VN')} m³/s`,
                cls: isEmergency
                  ? 'border-red-400/70 bg-red-950/85 text-red-100'
                  : isAlert
                  ? 'border-amber-400/70 bg-amber-950/85 text-amber-100'
                  : 'border-emerald-400/70 bg-slate-900/85 text-emerald-100',
              },
              {
                id: 'hoHa',
                title: 'Hồ Ea Súp Hạ',
                sub: `${iotData.hoHa.elevation.toFixed(2)} m · Cấm lồng bè`,
                cls: 'border-cyan-400/70 bg-slate-900/85 text-cyan-100',
              },
              {
                id: 'tk293',
                title: 'Rừng TK-293',
                sub: `${activeTemp.toFixed(1)}°C · ${activeSmoke} ppm`,
                cls: fireRisk
                  ? 'border-orange-400/80 bg-red-950/85 text-orange-100'
                  : 'border-emerald-400/70 bg-slate-900/85 text-emerald-100',
              },
              {
                id: 'downstream',
                title: 'Hạ du 9 Thôn',
                sub:
                  hydraulicModel.totalFloodedAreaHa > 0
                    ? `${hydraulicModel.affectedHouseholds} hộ ngập`
                    : 'An toàn',
                cls:
                  hydraulicModel.totalFloodedAreaHa > 300
                    ? 'border-red-400/70 bg-red-950/85 text-red-100'
                    : hydraulicModel.totalFloodedAreaHa > 0
                    ? 'border-amber-400/70 bg-amber-950/85 text-amber-100'
                    : 'border-emerald-400/70 bg-slate-900/85 text-emerald-100',
              },
            ].map((item) => (
              <div
                key={item.id}
                ref={(el) => {
                  labelRefs.current[item.id] = el;
                }}
                className={`absolute top-0 left-0 px-2.5 py-1 rounded-lg border backdrop-blur-md shadow-lg transition-opacity duration-150 ${item.cls}`}
              >
                <div className="text-[11px] font-bold leading-tight whitespace-nowrap">
                  {item.title}
                </div>
                <div className="text-[10px] opacity-90 whitespace-nowrap">{item.sub}</div>
              </div>
            ))}
          </div>

          {/* 4 nút góc nhìn nhanh */}
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10">
            {(
              [
                { id: 'ALL', label: 'Toàn lưu vực' },
                { id: 'DAM', label: 'Đập 3 cửa tràn' },
                { id: 'DOWNSTREAM', label: 'Hạ du 9 thôn' },
                { id: 'FOREST', label: 'Đồi rừng TK-293' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => applyCameraPreset(p.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold backdrop-blur-md border transition ${
                  activePreset === p.id
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-lg shadow-cyan-500/25'
                    : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:bg-slate-800'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* HUD thông số góc trên phải */}
          <div className="absolute top-3 right-3 bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-3 py-2 text-[11px] text-slate-200 space-y-1 max-w-[235px] z-10">
            <div className="flex items-center justify-between gap-2 font-semibold text-white">
              <span className="flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-cyan-400" />
                {scenarioId ? `Kịch bản ${scenarioId}` : 'Vận hành thực tế'}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] ${
                  isEmergency
                    ? 'bg-red-500/25 text-red-300'
                    : isAlert
                    ? 'bg-amber-500/25 text-amber-300'
                    : 'bg-emerald-500/25 text-emerald-300'
                }`}
              >
                {isEmergency ? 'BĐ III' : isAlert ? 'Cảnh báo' : 'An toàn'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Hồ Thượng (Z):</span>
              <span className="font-bold text-cyan-300">{iotData.hoThuong.elevation.toFixed(2)} m</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Xả tràn ({openGates}/3 cửa):</span>
              <span className="font-bold text-amber-300">
                {iotData.hoThuong.discharge.toLocaleString('vi-VN')} m³/s
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Ngập hạ du:</span>
              <span className="font-bold text-rose-300">
                {hydraulicModel.totalFloodedAreaHa.toFixed(1)} ha · {hydraulicModel.affectedHouseholds} hộ
              </span>
            </div>
          </div>

          <div className="absolute bottom-2.5 left-3 text-[11px] text-slate-200 bg-slate-900/75 px-2.5 py-1 rounded-lg border border-slate-700/70 backdrop-blur-sm">
            {gameMode
              ? 'Phím W A S D hoặc Mũi tên (hoặc D-pad) để lái xe tuần tra khám phá 5 trạm!'
              : 'Kéo chuột trái xoay • Chuột phải dịch chuyển • Cuộn để phóng to/thu nhỏ'}
          </div>

          {/* GAME HUD: Tiến độ Khám phá, Thẻ Kiến thức & D-Pad cảm ứng */}
          {gameMode && (
            <>
              {levelUpBanner && (
                <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 px-5 py-2.5 rounded-2xl shadow-2xl border-2 border-white font-black text-center animate-bounce">
                  <div className="text-sm sm:text-base tracking-wide">⭐ THĂNG CẤP LV.{levelUpBanner.level}! ⭐</div>
                  <div className="text-[11px] font-bold">
                    {levelUpBanner.title} • +15 Max HP • +10 Max Năng lượng • Hồi đầy 100%
                  </div>
                </div>
              )}

              <div className="absolute top-14 left-3 bg-slate-950/88 border border-emerald-400/50 rounded-xl px-3 py-2.5 text-[11px] text-white space-y-1.5 z-20 backdrop-blur-md w-64">
                <div className="font-bold text-emerald-300 flex items-center justify-between">
                  <span className="flex items-center gap-1"><Trophy className="w-3.5 h-3.5 text-amber-400" /> SINH TỒN EA SÚP</span>
                  <span className="font-mono text-amber-300">{survivalSec}s · {score}đ</span>
                </div>
                {/* Huy hiệu Level & Thanh XP */}
                <div className="bg-slate-900/90 border border-violet-400/40 rounded-lg px-2 py-1.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-black text-amber-300">LV.{playerLevel} · {getLevelTitle(playerLevel)}</span>
                    <span className="font-mono text-violet-300">{playerXp}/{xpToNext} XP</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-400 transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.round((playerXp / Math.max(1, xpToNext)) * 100))}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px]"><span>❤️ An toàn (HP)</span><span>{hp}/{getMaxHp(playerLevel)}</span></div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div className={`h-full ${hp < 35 ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, Math.round((hp / getMaxHp(playerLevel)) * 100))}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px]"><span>⚡ Năng lượng (Shift tăng tốc)</span><span>{energy}/{getMaxEnergy(playerLevel)}</span></div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-cyan-400" style={{ width: `${Math.min(100, Math.round((energy / getMaxEnergy(playerLevel)) * 100))}%` }} />
                  </div>
                </div>
                <div className="text-[10px] text-slate-300 flex items-center justify-between flex-wrap gap-1">
                  <span>Trạm: <strong>{discoveredIds.length}/{EXPLORATION_CHECKPOINTS.length}</strong></span>
                  <span className={woodCount > 5 ? 'text-rose-400 font-bold animate-pulse' : ''}>
                    🪵 Gỗ: <strong>{woodCount}/5</strong> · 🎒 Balo Cá: <strong>{fishCount}</strong> · 🩹 <strong>{firstAidCount}</strong>
                  </span>
                </div>
                {hazardMsg && (
                  <div className="text-[10px] font-bold px-2 py-1 rounded bg-slate-900 border border-amber-400/40 text-amber-300">
                    {hazardMsg}
                  </div>
                )}

                {/* Nút Balo & Hành động Sinh Tồn theo vị trí */}
                <div className="flex flex-wrap gap-1 pt-1">
                  <button
                    onClick={() => setShowBackpack((b) => !b)}
                    className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer border ${
                      showBackpack
                        ? 'bg-amber-400 text-slate-950 border-amber-200'
                        : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-amber-500/40'
                    }`}
                  >
                    🎒 Balo ({equippedTool === 'AXE' ? 'Rìu' : equippedTool === 'ROD' ? 'Cần câu' : 'Tay không'})
                  </button>
                  {nearAction.tree && (
                    <button
                      onClick={handleChopTree}
                      className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold cursor-pointer"
                    >
                      🪓 Chặt Cây
                    </button>
                  )}
                  {nearAction.water && (
                    <button
                      onClick={handleFish}
                      className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold cursor-pointer"
                    >
                      🎣 Câu Cá
                    </button>
                  )}
                  {nearAction.safe && (
                    <button
                      onClick={handleLearnFirstAid}
                      className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer"
                    >
                      🩹 Học Sơ Cứu
                    </button>
                  )}
                  {fishCount >= 1 && woodCount >= 1 && (
                    <button
                      onClick={handleCookFood}
                      className="px-2 py-1 rounded bg-orange-600 hover:bg-orange-500 text-white text-[10px] font-bold cursor-pointer"
                    >
                      🔥 Nấu Cá (+40 HP)
                    </button>
                  )}
                </div>

                {/* Ngăn Balo khi bấm vào nút Balo */}
                {showBackpack && (
                  <div className="mt-1.5 p-2 rounded-lg bg-slate-900/95 border border-amber-400/50 space-y-1.5 text-[10px]">
                    <div className="font-bold text-amber-300 flex justify-between">
                      <span>🎒 BALO SINH TỒN</span>
                      <button onClick={() => setShowBackpack(false)} className="text-slate-400 hover:text-white cursor-pointer">Đóng</button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <button
                        onClick={() => setEquippedTool('NONE')}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${equippedTool === 'NONE' ? 'bg-cyan-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'}`}
                      >
                        ✋ Tay không
                      </button>
                      <button
                        onClick={() => setEquippedTool('AXE')}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${equippedTool === 'AXE' ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'}`}
                      >
                        🪓 Cầm Rìu
                      </button>
                      <button
                        onClick={() => setEquippedTool('ROD')}
                        className={`px-1.5 py-0.5 rounded cursor-pointer ${equippedTool === 'ROD' ? 'bg-sky-400 text-slate-950 font-bold' : 'bg-slate-800 text-slate-300'}`}
                      >
                        🎣 Cầm Cần câu
                      </button>
                    </div>
                    <div className="text-slate-200 flex justify-between pt-0.5 border-t border-slate-800">
                      <span>🐟 Cá trong balo: <strong>{fishCount}</strong></span>
                      <span>🪵 Gỗ: <strong>{woodCount}</strong></span>
                    </div>
                  </div>
                )}
              </div>

              {actionToast && (
                <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-emerald-600 text-white px-3.5 py-1.5 rounded-full text-xs font-bold shadow-lg z-30">
                  {actionToast}
                </div>
              )}

              {firstAidLesson && (
                <div className="absolute bottom-14 left-1/2 -translate-x-1/2 bg-slate-950/95 border-2 border-emerald-400 rounded-xl px-4 py-3 max-w-md w-[92%] text-xs text-white shadow-2xl z-30">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-emerald-300">🩹 BÀI HỌC SƠ CỨU (+30 HP): {firstAidLesson.title}</span>
                    <button
                      onClick={() => setFirstAidLesson(null)}
                      className="text-slate-400 hover:text-white text-[11px] cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-200 mt-1.5 leading-relaxed">{firstAidLesson.steps}</p>
                </div>
              )}

              {gameOver && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm z-30 flex items-center justify-center p-4">
                  <div className="bg-slate-900 border-2 border-rose-500 rounded-2xl p-5 max-w-sm w-full text-center space-y-3 text-white">
                    <div className="text-lg font-black text-rose-400">XE TUẦN TRA BỊ HƯ HẠI!</div>
                    <div className="text-xs text-slate-300">
                      Thời gian sống sót: <strong className="text-white">{survivalSec}s</strong> • Điểm: <strong className="text-amber-300">{score} PTS</strong>
                    </div>
                    <button
                      onClick={resetSurvivalGame}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      Chơi lại Sinh Tồn 3D
                    </button>
                  </div>
                </div>
              )}

              {activeDiscovery && (
                <div className="absolute bottom-12 left-1/2 -translate-x-1/2 bg-slate-950/92 border border-cyan-400/60 rounded-xl px-4 py-2.5 max-w-md w-[90%] text-xs text-white shadow-2xl z-20 backdrop-blur-md">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-cyan-300">✓ Đã khám phá: {activeDiscovery.title} (+200đ)</span>
                    <button
                      onClick={() => setActiveDiscovery(null)}
                      className="text-slate-400 hover:text-white text-[11px] cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-200 mt-1">{activeDiscovery.fact}</p>
                </div>
              )}

              {/* D-Pad cảm ứng cho điện thoại & chuột */}
              <div className="absolute bottom-4 right-4 grid grid-cols-3 gap-1 w-28 h-28 z-20 select-none">
                <div />
                <button
                  onPointerDown={() => (keysPressedRef.current['w'] = true)}
                  onPointerUp={() => (keysPressedRef.current['w'] = false)}
                  onPointerLeave={() => (keysPressedRef.current['w'] = false)}
                  className="bg-slate-900/85 active:bg-cyan-500 text-white rounded-lg border border-cyan-400/40 flex items-center justify-center cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <div />
                <button
                  onPointerDown={() => (keysPressedRef.current['a'] = true)}
                  onPointerUp={() => (keysPressedRef.current['a'] = false)}
                  onPointerLeave={() => (keysPressedRef.current['a'] = false)}
                  className="bg-slate-900/85 active:bg-cyan-500 text-white rounded-lg border border-cyan-400/40 flex items-center justify-center cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  onPointerDown={() => (keysPressedRef.current['s'] = true)}
                  onPointerUp={() => (keysPressedRef.current['s'] = false)}
                  onPointerLeave={() => (keysPressedRef.current['s'] = false)}
                  className="bg-slate-900/85 active:bg-cyan-500 text-white rounded-lg border border-cyan-400/40 flex items-center justify-center cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  onPointerDown={() => (keysPressedRef.current['d'] = true)}
                  onPointerUp={() => (keysPressedRef.current['d'] = false)}
                  onPointerLeave={() => (keysPressedRef.current['d'] = false)}
                  className="bg-slate-900/85 active:bg-cyan-500 text-white rounded-lg border border-cyan-400/40 flex items-center justify-center cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Thanh điều khiển thủ công */}
        <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          {gameMode && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => {
                  setGameEnv({ z: 216.3, q: 45, temp: 32.4, smoke: 11 });
                }}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition bg-rose-600 text-white shadow-md hover:bg-rose-500"
              >
                🌋 Thiên Tai (Đặt lại an toàn)
              </button>
            </div>
          )}

          {gameMode ? (
            <div className="flex-1 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <span className="text-xs text-cyan-300 whitespace-nowrap flex items-center gap-1 font-semibold">
                  <Waves className="w-3.5 h-3.5 text-cyan-400" />
                  Mưa & Lũ 3D:
                </span>
                <input
                  type="range"
                  min={205.4}
                  max={219.8}
                  step={0.01}
                  value={gameEnv.z}
                  onChange={(e) => {
                    const z = parseFloat(e.target.value);
                    setGameEnv((prev) => ({ ...prev, z, q: calcGameQ(z) }));
                  }}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <span className="text-xs font-bold text-cyan-300 w-14 text-right">
                  {gameEnv.z.toFixed(2)}m
                </span>
              </div>

              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <span className="text-xs text-orange-300 whitespace-nowrap flex items-center gap-1 font-semibold">
                  <Flame className="w-3.5 h-3.5 text-orange-400" />
                  Cháy rừng 3D:
                </span>
                <input
                  type="range"
                  min={26}
                  max={55}
                  step={0.5}
                  value={gameEnv.temp}
                  onChange={(e) => {
                    const t = parseFloat(e.target.value);
                    setGameEnv((prev) => ({
                      ...prev,
                      temp: t,
                      smoke: t >= 45 ? 65 : t >= 36 ? 32 : 11,
                    }));
                  }}
                  className="w-full accent-orange-400 cursor-pointer"
                />
                <span className="text-xs font-bold text-orange-300 w-12 text-right">
                  {gameEnv.temp.toFixed(1)}°C
                </span>
              </div>
            </div>
          ) : activePreset === 'FOREST' ? (
            <>
              <div className="flex items-center gap-3 flex-1 min-w-[230px]">
                <span className="text-xs text-orange-300 whitespace-nowrap flex items-center gap-1.5 font-semibold">
                  <Flame className="w-4 h-4 text-orange-400" />
                  Nhiệt độ TK-293 (3D):
                </span>
                <input
                  type="range"
                  min={26}
                  max={55}
                  step={0.5}
                  value={iotData.tk293.temperature}
                  onChange={(e) => {
                    const t = parseFloat(e.target.value);
                    setIotData(
                      {
                        ...iotData,
                        tk293: {
                          ...iotData.tk293,
                          temperature: t,
                          smokeCo: t >= 45 ? 65 : t >= 36 ? 32 : 11,
                        },
                      },
                      { broadcast: true }
                    );
                  }}
                  className="w-full accent-orange-400 cursor-pointer"
                />
                <span className="text-xs font-bold text-orange-300 w-16 text-right">
                  {iotData.tk293.temperature.toFixed(1)}°C
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { t: 32.4, s: 11, label: '32.4°C (Ổn định)' },
                  { t: 41.5, s: 35, label: '41.5°C (Nguy cơ cao)' },
                  { t: 48.0, s: 72, label: '48.0°C (Cháy rừng Đỏ)' },
                ].map((f) => (
                  <button
                    key={f.t}
                    onClick={() =>
                      setIotData(
                        { ...iotData, tk293: { ...iotData.tk293, temperature: f.t, smokeCo: f.s } },
                        { broadcast: true }
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                      Math.abs(iotData.tk293.temperature - f.t) < 0.8
                        ? 'bg-orange-500 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 flex-1 min-w-[230px]">
                <span className="text-xs text-slate-300 whitespace-nowrap flex items-center gap-1.5">
                  <Waves className="w-4 h-4 text-cyan-400" />
                  Mực nước 3D:
                </span>
                <input
                  type="range"
                  min={205.4}
                  max={219.8}
                  step={0.01}
                  value={iotData.hoThuong.elevation}
                  onChange={(e) => updateHoThuongElevation(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <span className="text-xs font-bold text-cyan-300 w-16 text-right">
                  {iotData.hoThuong.elevation.toFixed(2)}m
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { z: 216.3, label: '216.30m (An toàn)' },
                  { z: 217.54, label: '217.54m (BĐ I)' },
                  { z: 217.85, label: '217.85m (BĐ III)' },
                  { z: 218.62, label: '218.62m (P=1%)' },
                ].map((m) => (
                  <button
                    key={m.z}
                    onClick={() => updateHoThuongElevation(m.z)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                      Math.abs(iotData.hoThuong.elevation - m.z) < 0.03
                        ? 'bg-cyan-500 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
                <button
                  onClick={() => applyMikeFloodScenario('KB2_1')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition ${
                    scenarioId === 'KB2_1'
                      ? 'bg-red-600 text-white'
                      : 'bg-red-950/70 text-red-300 border border-red-500/40 hover:bg-red-900/70'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  KB2.1 Vỡ đập
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
