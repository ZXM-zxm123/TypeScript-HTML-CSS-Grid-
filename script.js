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
 * 难度配置
 * @type {Record<Difficulty, { stayTime: number, interval: number }>}
 */
const DIFFICULTY_CONFIG = {
  easy: { stayTime: 1200, interval: 1000 },
  normal: { stayTime: 1000, interval: 800 },
  hard: { stayTime: 700, interval: 500 }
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
    /** @type {Map<number, number>} */
    this.moleTimeouts = new Map();
    /** @type {number | null} */
    this.activeMoleIndex = null;
    /** @type {MoleType | null} */
    this.activeMoleType = null;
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
    this.activeMoleIndex = null;
    this.activeMoleType = null;
    this.clearAllTimeouts();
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
    this.moleTimeouts.forEach((timeoutId) => {
      clearTimeout(timeoutId);
    });
    this.moleTimeouts.clear();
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

    // 游戏板点击事件（使用事件委托）
    this.ui.elements.gameBoard.addEventListener('click', (e) => {
      const target = /** @type {HTMLElement} */ (e.target);
      const mole = target.closest('.mole');
      if (mole && mole.classList.contains('visible')) {
        const index = parseInt(mole.getAttribute('data-index') || '-1', 10);
        this.hitMole(index);
      }
    });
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
    
    // 如果当前有活跃地鼠，先隐藏它
    if (this.gameState.activeMoleIndex !== null) {
      this.hideMole(this.gameState.activeMoleIndex);
    }

    // 随机选择一个洞
    let newIndex;
    do {
      newIndex = Math.floor(Math.random() * totalHoles);
    } while (newIndex === this.gameState.activeMoleIndex && totalHoles > 1);

    // 随机选择地鼠类型
    const moleType = this.getRandomMoleType();

    this.gameState.activeMoleIndex = newIndex;
    this.gameState.activeMoleType = moleType;

    // 显示地鼠
    this.showMole(newIndex, moleType);

    // 设置地鼠消失定时器
    const config = DIFFICULTY_CONFIG[this.gameState.difficulty];
    const timeoutId = window.setTimeout(() => {
      if (this.gameState.activeMoleIndex === newIndex) {
        // 地鼠自然消失，重置连击（如果不是炸弹）
        if (moleType !== 'bomb') {
          this.gameState.combo = 0;
          this.ui.updateDisplay();
        }
        this.hideMole(newIndex);
        this.gameState.activeMoleIndex = null;
        this.gameState.activeMoleType = null;
      }
      this.gameState.moleTimeouts.delete(newIndex);
    }, config.stayTime);

    this.gameState.moleTimeouts.set(newIndex, timeoutId);
  }

  /**
   * 显示地鼠
   * @param {number} index
   * @param {MoleType} type
   */
  showMole(index, type) {
    const moles = this.ui.elements.gameBoard.querySelectorAll('.mole');
    const mole = /** @type {HTMLElement} */ (moles[index]);
    
    if (!mole) return;

    // 设置地鼠类型
    mole.className = 'mole ' + type;
    
    // 添加出现动画
    mole.classList.add('mole-appear');
    
    // 显示地鼠
    setTimeout(() => {
      mole.classList.add('visible');
      mole.classList.remove('mole-appear');
    }, 10);
  }

  /**
   * 隐藏地鼠
   * @param {number} index
   */
  hideMole(index) {
    const moles = this.ui.elements.gameBoard.querySelectorAll('.mole');
    const mole = /** @type {HTMLElement} */ (moles[index]);
    
    if (!mole || !mole.classList.contains('visible')) return;

    // 添加消失动画
    mole.classList.add('mole-disappear');
    
    setTimeout(() => {
      mole.classList.remove('visible', 'mole-disappear');
      mole.className = 'mole';
    }, 300);

    // 清除定时器
    const timeoutId = this.gameState.moleTimeouts.get(index);
    if (timeoutId) {
      clearTimeout(timeoutId);
      this.gameState.moleTimeouts.delete(index);
    }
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
    this.gameState.activeMoleIndex = null;
    this.gameState.activeMoleType = null;
  }

  /**
   * 打击地鼠
   * @param {number} index
   */
  hitMole(index) {
    if (!this.gameState.isPlaying || this.gameState.isPaused) return;
    if (this.gameState.activeMoleIndex !== index) return;

    const moleType = this.gameState.activeMoleType;
    if (!moleType) return;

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

    // 隐藏地鼠
    this.hideMole(index);
    this.gameState.activeMoleIndex = null;
    this.gameState.activeMoleType = null;
  }
}

// 页面加载完成后初始化游戏
document.addEventListener('DOMContentLoaded', () => {
  new WhackAMoleGame();
});
