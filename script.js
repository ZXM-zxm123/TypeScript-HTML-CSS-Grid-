/**
 * 打地鼠游戏 - 核心逻辑
 * TypeScript 风格实现
 */

// 类型定义
/**
 * @typedef {'normal' | 'bomb' | 'gold'} MoleType
 * @typedef {'easy' | 'normal' | 'hard'} Difficulty
 * @typedef {'grass' | 'halloween' | 'dark'} Theme
 * @typedef {3 | 4} GridSize
 */

/**
 * 动画和时间配置
 */
const ANIMATION_CONFIG = {
  appearDuration: 300,
  disappearDuration: 300,
  clickGracePeriod: 150,
  extraClickWindow: 100
};

/**
 * 难度配置
 * @type {Record<Difficulty, { stayTime: number, interval: number, effectiveVisibleTime: number }>}
 */
const DIFFICULTY_CONFIG = {
  easy: { 
    stayTime: 1200, 
    interval: 1000,
    effectiveVisibleTime: 1200 + ANIMATION_CONFIG.extraClickWindow
  },
  normal: { 
    stayTime: 1000, 
    interval: 800,
    effectiveVisibleTime: 1000 + ANIMATION_CONFIG.extraClickWindow
  },
  hard: { 
    stayTime: 700, 
    interval: 500,
    effectiveVisibleTime: 700 + ANIMATION_CONFIG.extraClickWindow
  }
};

/**
 * 地鼠分数配置
 * @type {Record<MoleType, number>}
 */
const MOLE_SCORES = {
  normal: 10,
  bomb: -5,
  gold: 30
};

/**
 * 地鼠概率配置
 * @type {Record<MoleType, number>}
 */
const MOLE_PROBABILITIES = {
  normal: 0.7,
  bomb: 0.15,
  gold: 0.15
};

/**
 * @typedef {'appearing' | 'visible' | 'disappearing' | 'hit'} MoleState
 */

/**
 * 地鼠信息
 * @typedef {Object} MoleInfo
 * @property {number} index
 * @property {MoleType} type
 * @property {MoleState} state
 * @property {number} appearTime - 出现时间戳
 * @property {number} clickableUntil - 可点击截止时间戳
 * @property {number | null} timeoutId
 */

/**
 * 游戏状态类
 */
class GameState {
  constructor() {
    /** @type {number} */
    this.score = 0;
    /** @type {number} */
    this.timer = 60;
    /** @type {number} */
    this.combo = 0;
    /** @type {boolean} */
    this.isPlaying = false;
    /** @type {boolean} */
    this.isPaused = false;
    /** @type {Difficulty} */
    this.difficulty = 'easy';
    /** @type {GridSize} */
    this.gridSize = 3;
    /** @type {Theme} */
    this.theme = 'grass';
    /** @type {number | null} */
    this.timerInterval = null;
    /** @type {number | null} */
    this.moleInterval = null;
    /** @type {Map<number, MoleInfo>} */
    this.activeMoles = new Map();
  }

  /**
   * 重置游戏状态
   */
  reset() {
    this.score = 0;
    this.timer = 60;
    this.combo = 0;
    this.isPlaying = false;
    this.isPaused = false;
    this.clearAllTimeouts();
    this.activeMoles.clear();
  }

  /**
   * 清除所有定时器
   */
  clearAllTimeouts() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    if (this.moleInterval) {
      clearInterval(this.moleInterval);
      this.moleInterval = null;
    }
    this.activeMoles.forEach((mole) => {
      if (mole.timeoutId !== null) {
        clearTimeout(mole.timeoutId);
      }
    });
  }

  /**
   * 添加地鼠
   * @param {number} index
   * @param {MoleType} type
   * @param {number} effectiveVisibleTime
   */
  addMole(index, type, effectiveVisibleTime) {
    const now = Date.now();
    /** @type {MoleInfo} */
    const moleInfo = {
      index,
      type,
      state: 'appearing',
      appearTime: now,
      clickableUntil: now + effectiveVisibleTime + ANIMATION_CONFIG.appearDuration,
      timeoutId: null
    };
    this.activeMoles.set(index, moleInfo);
    return moleInfo;
  }

  /**
   * 获取可点击的地鼠
   * @param {number} index
   * @returns {MoleInfo | null}
   */
  getClickableMole(index) {
    const mole = this.activeMoles.get(index);
    if (!mole) return null;
    
    const now = Date.now();
    // 地鼠在可点击时间范围内，且状态不是已击中
    if (now <= mole.clickableUntil && mole.state !== 'hit') {
      return mole;
    }
    return null;
  }

  /**
   * 标记地鼠为已击中
   * @param {number} index
   */
  markMoleAsHit(index) {
    const mole = this.activeMoles.get(index);
    if (mole) {
      mole.state = 'hit';
      if (mole.timeoutId !== null) {
        clearTimeout(mole.timeoutId);
        mole.timeoutId = null;
      }
    }
  }

  /**
   * 开始地鼠消失过程
   * @param {number} index
   */
  startMoleDisappearing(index) {
    const mole = this.activeMoles.get(index);
    if (mole && mole.state !== 'hit') {
      mole.state = 'disappearing';
    }
  }

  /**
   * 移除地鼠
   * @param {number} index
   */
  removeMole(index) {
    const mole = this.activeMoles.get(index);
    if (mole && mole.timeoutId !== null) {
      clearTimeout(mole.timeoutId);
    }
    this.activeMoles.delete(index);
  }

  /**
   * 获取当前主要地鼠（用于兼容旧逻辑）
   * @returns {MoleInfo | null}
   */
  getPrimaryMole() {
    // 优先返回 visible 状态的地鼠，然后是 appearing，最后是 disappearing
    let primary = null;
    let bestPriority = 3; // disappearing priority
    
    const priorities = {
      'visible': 1,
      'appearing': 2,
      'disappearing': 3,
      'hit': 4
    };

    this.activeMoles.forEach((mole) => {
      const priority = priorities[mole.state] || 5;
      if (priority < bestPriority) {
        bestPriority = priority;
        primary = mole;
      }
    });
    
    return primary;
  }
}

/**
 * 本地存储管理类
 */
class StorageManager {
  constructor() {
    /** @type {string} */
    this.prefix = 'whack_a_mole_';
  }

  /**
   * 获取指定难度的最高分
   * @param {Difficulty} difficulty
   * @returns {number}
   */
  getHighScore(difficulty) {
    const key = this.prefix + 'high_score_' + difficulty;
    const value = localStorage.getItem(key);
    return value ? parseInt(value, 10) : 0;
  }

  /**
   * 设置指定难度的最高分
   * @param {Difficulty} difficulty
   * @param {number} score
   * @returns {boolean} 是否是新纪录
   */
  setHighScore(difficulty, score) {
    const currentHigh = this.getHighScore(difficulty);
    if (score > currentHigh) {
      const key = this.prefix + 'high_score_' + difficulty;
      localStorage.setItem(key, score.toString());
      return true;
    }
    return false;
  }

  /**
   * 获取保存的主题
   * @returns {Theme}
   */
  getTheme() {
    const value = localStorage.getItem(this.prefix + 'theme');
    return (/** @type {Theme} */ (value) || 'grass');
  }

  /**
   * 保存主题
   * @param {Theme} theme
   */
  setTheme(theme) {
    localStorage.setItem(this.prefix + 'theme', theme);
  }

  /**
   * 获取保存的难度
   * @returns {Difficulty}
   */
  getDifficulty() {
    const value = localStorage.getItem(this.prefix + 'difficulty');
    return (/** @type {Difficulty} */ (value) || 'easy');
  }

  /**
   * 保存难度
   * @param {Difficulty} difficulty
   */
  setDifficulty(difficulty) {
    localStorage.setItem(this.prefix + 'difficulty', difficulty);
  }

  /**
   * 获取保存的网格大小
   * @returns {GridSize}
   */
  getGridSize() {
    const value = localStorage.getItem(this.prefix + 'grid_size');
    return (/** @type {GridSize} */ (value ? parseInt(value, 10) : 3));
  }

  /**
   * 保存网格大小
   * @param {GridSize} size
   */
  setGridSize(size) {
    localStorage.setItem(this.prefix + 'grid_size', size.toString());
  }
}

/**
 * UI 管理类
 */
class UIManager {
  /**
   * @param {GameState} gameState
   * @param {StorageManager} storage
   */
  constructor(gameState, storage) {
    this.gameState = gameState;
    this.storage = storage;
    this.elements = this.getElements();
  }

  /**
   * 获取所有 DOM 元素
   * @private
   */
  getElements() {
    return {
      gameContainer: /** @type {HTMLElement} */ (document.getElementById('gameContainer')),
      gameBoard: /** @type {HTMLElement} */ (document.getElementById('gameBoard')),
      timerDisplay: /** @type {HTMLElement} */ (document.getElementById('timer')),
      scoreDisplay: /** @type {HTMLElement} */ (document.getElementById('score')),
      comboDisplay: /** @type {HTMLElement} */ (document.getElementById('combo')),
      highScoreDisplay: /** @type {HTMLElement} */ (document.getElementById('highScore')),
      startBtn: /** @type {HTMLButtonElement} */ (document.getElementById('startBtn')),
      pauseBtn: /** @type {HTMLButtonElement} */ (document.getElementById('pauseBtn')),
      resetBtn: /** @type {HTMLButtonElement} */ (document.getElementById('resetBtn')),
      difficultyBtns: /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('.difficulty-btn')),
      gridBtns: /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('.grid-btn')),
      themeBtns: /** @type {NodeListOf<HTMLButtonElement>} */ (document.querySelectorAll('.theme-btn')),
      gameOverModal: /** @type {HTMLElement} */ (document.getElementById('gameOverModal')),
      finalScore: /** @type {HTMLElement} */ (document.getElementById('finalScore')),
      newHighScore: /** @type {HTMLElement} */ (document.getElementById('newHighScore')),
      playAgainBtn: /** @type {HTMLButtonElement} */ (document.getElementById('playAgainBtn'))
    };
  }

  /**
   * 更新显示
   */
  updateDisplay() {
    this.elements.timerDisplay.textContent = this.gameState.timer.toString();
    this.elements.scoreDisplay.textContent = this.gameState.score.toString();
    this.elements.comboDisplay.textContent = this.gameState.combo.toString();
    this.elements.highScoreDisplay.textContent = this.storage.getHighScore(this.gameState.difficulty).toString();
  }

  /**
   * 设置按钮状态
   * @param {boolean} isPlaying
   * @param {boolean} isPaused
   */
  setButtonStates(isPlaying, isPaused) {
    this.elements.startBtn.disabled = isPlaying && !isPaused;
    this.elements.startBtn.textContent = isPaused ? '继续' : '开始游戏';
    this.elements.pauseBtn.disabled = !isPlaying;
    this.elements.pauseBtn.textContent = isPaused ? '恢复' : '暂停';
    
    // 游戏进行中禁用配置选项
    const configDisabled = isPlaying;
    this.elements.difficultyBtns.forEach(btn => {
      btn.disabled = configDisabled;
    });
    this.elements.gridBtns.forEach(btn => {
      btn.disabled = configDisabled;
    });
  }

  /**
   * 更新按钮激活状态
   * @param {NodeListOf<HTMLButtonElement>} buttons
   * @param {string} value
   * @param {string} attribute
   */
  updateActiveButton(buttons, value, attribute) {
    buttons.forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute(attribute) === value);
    });
  }

  /**
   * 应用主题
   * @param {Theme} theme
   */
  applyTheme(theme) {
    document.body.className = '';
    document.body.classList.add('theme-' + theme);
    this.updateActiveButton(this.elements.themeBtns, theme, 'data-theme');
  }

  /**
   * 显示分数弹出
   * @param {HTMLElement} element
   * @param {number} score
   * @param {boolean} [isBonus=false]
   */
  showScorePopup(element, score, isBonus = false) {
    const popup = document.createElement('div');
    popup.className = 'score-popup';
    
    if (score > 0) {
      popup.classList.add(isBonus ? 'bonus' : 'positive');
      popup.textContent = '+' + score;
    } else {
      popup.classList.add('negative');
      popup.textContent = score.toString();
    }

    const rect = element.getBoundingClientRect();
    popup.style.left = (rect.left + rect.width / 2) + 'px';
    popup.style.top = (rect.top + rect.height / 2) + 'px';
    popup.style.position = 'fixed';
    popup.style.transform = 'translate(-50%, -50%)';

    document.body.appendChild(popup);

    setTimeout(() => {
      popup.remove();
    }, 800);
  }

  /**
   * 显示游戏结束弹窗
   * @param {number} finalScore
   * @param {boolean} isNewHighScore
   */
  showGameOverModal(finalScore, isNewHighScore) {
    this.elements.finalScore.textContent = finalScore.toString();
    this.elements.newHighScore.classList.toggle('visible', isNewHighScore);
    this.elements.gameOverModal.classList.add('visible');
  }

  /**
   * 隐藏游戏结束弹窗
   */
  hideGameOverModal() {
    this.elements.gameOverModal.classList.remove('visible');
  }

  /**
   * 渲染游戏板
   */
  renderGameBoard() {
    const { gameBoard } = this.elements;
    const size = this.gameState.gridSize;
    
    gameBoard.innerHTML = '';
    gameBoard.className = 'game-board grid-' + size + 'x' + size;

    const totalHoles = size * size;
    for (let i = 0; i < totalHoles; i++) {
      const hole = document.createElement('div');
      hole.className = 'hole';
      hole.dataset.index = i.toString();
      
      const holeInner = document.createElement('div');
      holeInner.className = 'hole-inner';
      
      const mole = document.createElement('div');
      mole.className = 'mole';
      mole.dataset.index = i.toString();
      
      holeInner.appendChild(mole);
      hole.appendChild(holeInner);
      gameBoard.appendChild(hole);
    }
  }
}

/**
 * 游戏核心类
 */
class WhackAMoleGame {
  constructor() {
    this.gameState = new GameState();
    this.storage = new StorageManager();
    this.ui = new UIManager(this.gameState, this.storage);
    
    this.init();
  }

  /**
   * 初始化游戏
   */
  init() {
    // 加载保存的设置
    this.gameState.theme = this.storage.getTheme();
    this.gameState.difficulty = this.storage.getDifficulty();
    this.gameState.gridSize = this.storage.getGridSize();

    // 应用设置
    this.ui.applyTheme(this.gameState.theme);
    this.ui.renderGameBoard();
    this.ui.updateDisplay();
    this.ui.updateActiveButton(this.ui.elements.difficultyBtns, this.gameState.difficulty, 'data-difficulty');
    this.ui.updateActiveButton(this.ui.elements.gridBtns, this.gameState.gridSize.toString(), 'data-grid');

    // 绑定事件
    this.bindEvents();
  }

  /**
   * 绑定事件监听器
   */
  bindEvents() {
    // 游戏控制按钮
    this.ui.elements.startBtn.addEventListener('click', () => this.startGame());
    this.ui.elements.pauseBtn.addEventListener('click', () => this.togglePause());
    this.ui.elements.resetBtn.addEventListener('click', () => this.resetGame());
    this.ui.elements.playAgainBtn.addEventListener('click', () => {
      this.ui.hideGameOverModal();
      this.resetGame();
    });

    // 难度选择
    this.ui.elements.difficultyBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const difficulty = /** @type {Difficulty} */ (btn.getAttribute('data-difficulty'));
        this.setDifficulty(difficulty);
      });
    });

    // 网格大小选择
    this.ui.elements.gridBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const size = /** @type {GridSize} */ (parseInt(btn.getAttribute('data-grid') || '3', 10));
        this.setGridSize(size);
      });
    });

    // 主题选择
    this.ui.elements.themeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const theme = /** @type {Theme} */ (btn.getAttribute('data-theme'));
        this.setTheme(theme);
      });
    });

    // 游戏板点击事件（使用 mousedown/touchstart 消除延迟）
    const handleMoleClick = (/** @type {Event} */ e) => {
      const target = /** @type {HTMLElement} */ (e.target);
      const mole = target.closest('.mole');
      if (mole) {
        const index = parseInt(mole.getAttribute('data-index') || '-1', 10);
        // 使用新的可点击判定逻辑，不依赖 visible 类
        this.hitMole(index);
      }
    };

    // 使用 mousedown 和 touchstart 替代 click，消除移动端 300ms 延迟
    this.ui.elements.gameBoard.addEventListener('mousedown', handleMoleClick);
    this.ui.elements.gameBoard.addEventListener('touchstart', handleMoleClick, { passive: true });
  }

  /**
   * 设置难度
   * @param {Difficulty} difficulty
   */
  setDifficulty(difficulty) {
    this.gameState.difficulty = difficulty;
    this.storage.setDifficulty(difficulty);
    this.ui.updateActiveButton(this.ui.elements.difficultyBtns, difficulty, 'data-difficulty');
    this.ui.updateDisplay();
  }

  /**
   * 设置网格大小
   * @param {GridSize} size
   */
  setGridSize(size) {
    this.gameState.gridSize = size;
    this.storage.setGridSize(size);
    this.ui.updateActiveButton(this.ui.elements.gridBtns, size.toString(), 'data-grid');
    this.ui.renderGameBoard();
  }

  /**
   * 设置主题
   * @param {Theme} theme
   */
  setTheme(theme) {
    this.gameState.theme = theme;
    this.storage.setTheme(theme);
    this.ui.applyTheme(theme);
  }

  /**
   * 开始游戏
   */
  startGame() {
    if (this.gameState.isPlaying && !this.gameState.isPaused) return;

    if (!this.gameState.isPlaying) {
      this.gameState.reset();
      this.ui.renderGameBoard();
    }

    this.gameState.isPlaying = true;
    this.gameState.isPaused = false;

    this.ui.setButtonStates(true, false);
    this.ui.updateDisplay();

    // 启动倒计时
    this.gameState.timerInterval = window.setInterval(() => {
      this.gameState.timer--;
      this.ui.updateDisplay();

      if (this.gameState.timer <= 0) {
        this.endGame();
      }
    }, 1000);

    // 启动地鼠生成
    this.spawnMole();
    const config = DIFFICULTY_CONFIG[this.gameState.difficulty];
    this.gameState.moleInterval = window.setInterval(() => {
      this.spawnMole();
    }, config.interval);
  }

  /**
   * 暂停/继续游戏
   */
  togglePause() {
    if (!this.gameState.isPlaying) return;

    this.gameState.isPaused = !this.gameState.isPaused;
    this.ui.setButtonStates(this.gameState.isPlaying, this.gameState.isPaused);

    if (this.gameState.isPaused) {
      // 暂停：清除定时器但保留状态
      this.gameState.clearAllTimeouts();
      // 隐藏所有地鼠
      this.hideAllMoles();
    } else {
      // 继续：重新启动定时器
      this.gameState.timerInterval = window.setInterval(() => {
        this.gameState.timer--;
        this.ui.updateDisplay();

        if (this.gameState.timer <= 0) {
          this.endGame();
        }
      }, 1000);

      this.spawnMole();
      const config = DIFFICULTY_CONFIG[this.gameState.difficulty];
      this.gameState.moleInterval = window.setInterval(() => {
        this.spawnMole();
      }, config.interval);
    }
  }

  /**
   * 重置游戏
   */
  resetGame() {
    this.gameState.reset();
    this.ui.hideGameOverModal();
    this.ui.renderGameBoard();
    this.ui.updateDisplay();
    this.ui.setButtonStates(false, false);
  }

  /**
   * 结束游戏
   */
  endGame() {
    this.gameState.isPlaying = false;
    this.gameState.clearAllTimeouts();
    this.hideAllMoles();

    const isNewHighScore = this.storage.setHighScore(this.gameState.difficulty, this.gameState.score);
    
    this.ui.setButtonStates(false, false);
    this.ui.updateDisplay();
    this.ui.showGameOverModal(this.gameState.score, isNewHighScore);
  }

  /**
   * 随机选择地鼠类型
   * @returns {MoleType}
   */
  getRandomMoleType() {
    const random = Math.random();
    if (random < MOLE_PROBABILITIES.gold) {
      return 'gold';
    } else if (random < MOLE_PROBABILITIES.gold + MOLE_PROBABILITIES.bomb) {
      return 'bomb';
    }
    return 'normal';
  }

  /**
   * 生成地鼠
   */
  spawnMole() {
    if (!this.gameState.isPlaying || this.gameState.isPaused) return;

    const totalHoles = this.gameState.gridSize * this.gameState.gridSize;
    const config = DIFFICULTY_CONFIG[this.gameState.difficulty];
    
    // 处理已存在的地鼠：启动消失动画，但保持可点击一段时间
    this.gameState.activeMoles.forEach((mole, index) => {
      if (mole.state !== 'hit') {
        // 地鼠自然消失，重置连击（如果不是炸弹）
        if (mole.type !== 'bomb' && mole.state === 'visible') {
          this.gameState.combo = 0;
          this.ui.updateDisplay();
        }
        this.hideMole(index);
      }
    });

    // 随机选择一个洞（排除已击中的地鼠位置）
    let newIndex;
    const usedIndices = new Set();
    this.gameState.activeMoles.forEach((mole, index) => {
      if (mole.state === 'hit') {
        usedIndices.add(index);
      }
    });

    do {
      newIndex = Math.floor(Math.random() * totalHoles);
    } while (usedIndices.has(newIndex) && usedIndices.size < totalHoles);

    // 随机选择地鼠类型
    const moleType = this.getRandomMoleType();

    // 添加地鼠到状态管理
    const moleInfo = this.gameState.addMole(newIndex, moleType, config.effectiveVisibleTime);

    // 显示地鼠
    this.showMole(newIndex, moleType, moleInfo);

    // 设置地鼠消失定时器（使用 stayTime 作为视觉显示时间）
    const timeoutId = window.setTimeout(() => {
      const mole = this.gameState.activeMoles.get(newIndex);
      if (mole && mole.state !== 'hit') {
        // 地鼠自然消失，重置连击（如果不是炸弹）
        if (mole.type !== 'bomb' && mole.state === 'visible') {
          this.gameState.combo = 0;
          this.ui.updateDisplay();
        }
        this.hideMole(newIndex);
      }
    }, config.stayTime);

    moleInfo.timeoutId = timeoutId;
  }

  /**
   * 显示地鼠
   * @param {number} index
   * @param {MoleType} type
   * @param {MoleInfo} [moleInfo]
   */
  showMole(index, type, moleInfo) {
    const moles = this.ui.elements.gameBoard.querySelectorAll('.mole');
    const mole = /** @type {HTMLElement} */ (moles[index]);
    
    if (!mole) return;

    // 立即设置地鼠类型和 visible 类（先于动画）
    mole.className = 'mole ' + type + ' visible';
    
    // 添加出现动画类
    mole.classList.add('mole-appear');
    
    // 动画完成后更新状态
    setTimeout(() => {
      mole.classList.remove('mole-appear');
      // 更新地鼠状态为 visible
      if (moleInfo) {
        moleInfo.state = 'visible';
      }
    }, ANIMATION_CONFIG.appearDuration);
  }

  /**
   * 隐藏地鼠
   * @param {number} index
   */
  hideMole(index) {
    const moles = this.ui.elements.gameBoard.querySelectorAll('.mole');
    const mole = /** @type {HTMLElement} */ (moles[index]);
    
    if (!mole) return;

    // 更新地鼠状态为 disappearing（但仍可点击一段时间）
    this.gameState.startMoleDisappearing(index);

    // 添加消失动画
    mole.classList.add('mole-disappear');
    
    // 延迟完全隐藏，确保消失动画期间仍有视觉效果
    setTimeout(() => {
      mole.classList.remove('visible', 'mole-disappear', 'mole-appear');
      mole.className = 'mole';
      // 动画完成后才从状态中移除
      this.gameState.removeMole(index);
    }, ANIMATION_CONFIG.disappearDuration);
  }

  /**
   * 隐藏所有地鼠
   */
  hideAllMoles() {
    const moles = this.ui.elements.gameBoard.querySelectorAll('.mole');
    moles.forEach((mole) => {
      mole.classList.remove('visible', 'mole-appear', 'mole-disappear');
      mole.className = 'mole';
    });
    // 清除所有地鼠状态
    this.gameState.activeMoles.clear();
  }

  /**
   * 打击地鼠
   * @param {number} index
   */
  hitMole(index) {
    if (!this.gameState.isPlaying || this.gameState.isPaused) return;

    // 使用新的可点击判定逻辑
    const moleInfo = this.gameState.getClickableMole(index);
    if (!moleInfo) return;

    // 标记地鼠为已击中（防止重复点击）
    this.gameState.markMoleAsHit(index);

    const moleType = moleInfo.type;

    // 获取地鼠元素用于显示分数弹出
    const moles = this.ui.elements.gameBoard.querySelectorAll('.mole');
    const mole = /** @type {HTMLElement} */ (moles[index]);

    // 计算分数
    let score = MOLE_SCORES[moleType];
    let isBonus = false;

    if (moleType === 'bomb') {
      // 点击炸弹：扣分，重置连击
      this.gameState.combo = 0;
    } else {
      // 点击普通或金地鼠：增加连击
      this.gameState.combo++;
      
      // 检查连击奖励
      if (this.gameState.combo >= 3) {
        score += 5;
        isBonus = true;
      }
    }

    // 更新分数
    this.gameState.score = Math.max(0, this.gameState.score + score);

    // 显示分数弹出
    this.ui.showScorePopup(mole, score, isBonus);

    // 更新显示
    this.ui.updateDisplay();

    // 立即隐藏地鼠（视觉上）
    const molesAll = this.ui.elements.gameBoard.querySelectorAll('.mole');
    const moleElement = /** @type {HTMLElement} */ (molesAll[index]);
    if (moleElement) {
      moleElement.classList.remove('visible', 'mole-appear', 'mole-disappear');
      moleElement.className = 'mole';
    }
  }
}

// 页面加载完成后初始化游戏
document.addEventListener('DOMContentLoaded', () => {
  new WhackAMoleGame();
});
