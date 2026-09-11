const fs = require('fs');
const path = require('path');

/**
 * CapsuleStorage persists Bug Capsules to disk in JSON format,
 * ensuring they survive server restarts for hackathon demos.
 */
class CapsuleStorage {
  constructor(storageDir) {
    this.storageDir = storageDir || path.join(__dirname, '..', 'data');
    this.filePath = path.join(this.storageDir, 'capsules.json');
    this.capsules = new Map();
    this.init();
  }

  init() {
    try {
      if (!fs.existsSync(this.storageDir)) {
        fs.mkdirSync(this.storageDir, { recursive: true });
      }
      if (fs.existsSync(this.filePath)) {
        const data = fs.readFileSync(this.filePath, 'utf8');
        const list = JSON.parse(data);
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item && item.id) {
              this.capsules.set(item.id, item);
            }
          }
        }
      }
    } catch (err) {
      console.error('[Fusionix Storage] Error loading capsules from disk:', err);
    }
  }

  saveCapsule(capsule) {
    this.capsules.set(capsule.id, capsule);
    this.persist();
    return capsule;
  }

  getAllCapsules() {
    return Array.from(this.capsules.values()).sort(
      (a, b) => (b.timestamp || 0) - (a.timestamp || 0)
    );
  }

  getCapsuleById(id) {
    return this.capsules.get(id) || null;
  }

  clear() {
    this.capsules.clear();
    this.persist();
  }

  persist() {
    try {
      if (!fs.existsSync(this.storageDir)) {
        fs.mkdirSync(this.storageDir, { recursive: true });
      }
      const list = Array.from(this.capsules.values());
      const tempPath = `${this.filePath}.tmp.${Date.now()}`;
      fs.writeFileSync(tempPath, JSON.stringify(list, null, 2), 'utf8');
      fs.renameSync(tempPath, this.filePath);
    } catch (err) {
      console.error('[Fusionix Storage] Error persisting capsules to disk:', err);
    }
  }
}

module.exports = { CapsuleStorage };
