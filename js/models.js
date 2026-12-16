export class AccountUser {
  constructor({ id, label, role, ueCode = null, passwordHash = null }) {
    this.id = id;
    this.label = label;
    this.role = role;
    this.ueCode = ueCode;
    this.passwordHash = passwordHash;
  }

  hasPassword() {
    return Boolean(this.passwordHash);
  }

  setPassword(plainPassword) {
    this.passwordHash = AccountUser.hashPassword(plainPassword);
  }

  verifyPassword(plainPassword) {
    return this.passwordHash === AccountUser.hashPassword(plainPassword);
  }

  // Empreinte légère côté client pour ne jamais stocker le mot de passe en clair
  static hashPassword(value) {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
  }
}

export class NoteRecord {
  constructor({
    matricule,
    ueCode,
    cc = null,
    ex = null,
    te = null,
    moy20 = null,
    moy5 = null,
    grade = '',
    credits = 0,
    decision = 'NV'
  }) {
    this.matricule = matricule;
    this.ueCode = ueCode;
    this.cc = cc;
    this.ex = ex;
    this.te = te;
    this.moy20 = moy20;
    this.moy5 = moy5;
    this.grade = grade;
    this.credits = credits;
    this.decision = decision;
  }

  recalculateFromInputs(ccVal, exVal, teVal, ueCredits = 5) {
    this.cc = NoteRecord.#parseScore(ccVal, 'CC');
    this.ex = NoteRecord.#parseScore(exVal, 'EX');
    this.te = NoteRecord.#parseScore(teVal, 'TE');

    if (this.cc === null && this.ex === null && this.te === null) {
      this.moy20 = null;
      this.moy5 = null;
      this.grade = '';
      this.credits = 0;
      this.decision = 'AW';
      return;
    }

    if (this.ex === null) {
      this.moy20 = null;
      this.moy5 = null;
      this.grade = '';
      this.credits = 0;
      this.decision = 'NV';
      return;
    }

    const effectiveCc = this.cc ?? 0;
    const effectiveTe = this.te ?? 0;
    // Pondération standard LMD (30% évaluation continue/TP, 70% examen)
    const rawMoy20 = ((effectiveCc + effectiveTe) / 2) * 0.3 + this.ex * 0.7;
    this.moy20 = Math.round(rawMoy20 * 100) / 100;

    const scale = NoteRecord.#computeGradeScale(this.moy20);
    this.moy5 = scale.moy5;
    this.grade = scale.grade;
    this.decision = this.moy20 >= 10 ? 'VA' : 'NV';
    this.credits = this.decision === 'VA' ? ueCredits : 0;
  }

  static #parseScore(raw, fieldName) {
    if (raw === '' || raw === null || raw === undefined) return null;
    const num = Number(String(raw).replace(',', '.'));
    if (!Number.isFinite(num) || num < 0 || num > 20) {
      throw new Error(`La note ${fieldName} doit être comprise entre 0 et 20.`);
    }
    return Math.round(num * 100) / 100;
  }

  static #computeGradeScale(moy20) {
    if (moy20 >= 17.5) return { moy5: 4.33, grade: 'A' };
    if (moy20 >= 16.0) return { moy5: 4.0, grade: 'A-' };
    if (moy20 >= 15.0) return { moy5: 3.67, grade: 'B+' };
    if (moy20 >= 13.7) return { moy5: 3.33, grade: 'B' };
    if (moy20 >= 12.5) return { moy5: 3.0, grade: 'B-' };
    if (moy20 >= 11.3) return { moy5: 2.67, grade: 'C+' };
    if (moy20 >= 10.0) return { moy5: 2.33, grade: 'C' };
    if (moy20 >= 8.8) return { moy5: 2.0, grade: 'C-' };
    if (moy20 >= 7.5) return { moy5: 1.67, grade: 'D+' };
    if (moy20 >= 7.0) return { moy5: 1.33, grade: 'D' };
    return { moy5: 0, grade: 'E' };
  }
}