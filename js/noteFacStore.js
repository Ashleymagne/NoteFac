import { UE_CATALOG, INITIAL_TEACHERS, INITIAL_STUDENTS, INITIAL_GRADES_BY_UE } from './seedData.js';
import { AccountUser, NoteRecord } from './models.js';

const STORAGE_KEY = 'notefac_ud_l3_v1';

export class NoteFacStore {
  constructor() {
    this.state = this.#loadOrSeed();
  }

  getUeInfo(ueCode) {
    return UE_CATALOG.find((ue) => ue.code === ueCode) || { code: ueCode, title: ueCode, credits: 5 };
  }

  getStudent(matricule) {
    const cleanId = String(matricule || '').trim();
    const raw = this.state.students[cleanId];
    return raw ? new AccountUser(raw) : null;
  }

  getTeacher(identifiant) {
    const cleanId = String(identifiant || '').trim().toUpperCase();
    const raw = this.state.teachers[cleanId];
    return raw ? new AccountUser(raw) : null;
  }

  setUserPassword(role, userId, newPassword) {
    const trimmed = String(newPassword || '').trim();
    if (trimmed.length < 4) {
      throw new Error('Le mot de passe doit contenir au moins 4 caractères.');
    }

    if (role === 'student') {
      const user = this.getStudent(userId);
      if (!user) throw new Error('Matricule étudiant introuvable.');
      user.setPassword(trimmed);
      this.state.students[user.id] = user;
    } else if (role === 'teacher') {
      const user = this.getTeacher(userId);
      if (!user) throw new Error('Identifiant enseignant introuvable.');
      user.setPassword(trimmed);
      this.state.teachers[user.id] = user;
    }

    this.#commit();
  }

  getStudentTranscript(matricule) {
    const cleanId = String(matricule || '').trim();
    return UE_CATALOG.map((ue) => {
      const rawGrade = this.state.grades[ue.code]?.[cleanId] || {};
      return {
        ueCode: ue.code,
        ueTitle: ue.title,
        record: new NoteRecord({ matricule: cleanId, ueCode: ue.code, ...rawGrade })
      };
    });
  }

  getUeRoster(ueCode) {
    const ueGrades = this.state.grades[ueCode] || {};
    return Object.values(this.state.students).map((st) => {
      const rawGrade = ueGrades[st.id] || {};
      return {
        matricule: st.id,
        nomPrenom: st.label,
        record: new NoteRecord({ matricule: st.id, ueCode, ...rawGrade })
      };
    });
  }

  upsertStudentAndGrade(ueCode, { matricule, nomPrenom, cc, ex, te }) {
    const cleanMat = String(matricule || '').trim();
    if (!cleanMat) {
      throw new Error("Le matricule de l'étudiant est obligatoire.");
    }

    let student = this.getStudent(cleanMat);
    if (!student) {
      const cleanName = String(nomPrenom || '').trim().toUpperCase();
      if (!cleanName) {
        throw new Error('Le nom et prénom sont requis pour ajouter un nouvel étudiant.');
      }
      student = new AccountUser({
        id: cleanMat,
        label: cleanName,
        role: 'student',
        passwordHash: null
      });
      this.state.students[cleanMat] = student;
    }

    const record = this.saveUeGrade(ueCode, cleanMat, { cc, ex, te });
    return { student, record };
  }

  saveUeGrade(ueCode, matricule, { cc, ex, te }) {
    const ue = this.getUeInfo(ueCode);
    const existing = this.state.grades[ueCode]?.[matricule] || {};
    const record = new NoteRecord({ matricule, ueCode, ...existing });
    record.recalculateFromInputs(cc, ex, te, ue.credits);

    if (!this.state.grades[ueCode]) {
      this.state.grades[ueCode] = {};
    }
    this.state.grades[ueCode][matricule] = {
      cc: record.cc,
      ex: record.ex,
      te: record.te,
      moy20: record.moy20,
      moy5: record.moy5,
      grade: record.grade,
      credits: record.credits,
      decision: record.decision
    };

    this.#commit();
    return record;
  }

  #loadOrSeed() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // Données corrompues : réinitialisation sûre sur les données officielles du PV
    }
    const seeded = this.#buildInitialState();
    this.#writeStorage(seeded);
    return seeded;
  }

  #buildInitialState() {
    const students = {};
    for (const st of INITIAL_STUDENTS) {
      students[st.matricule] = new AccountUser({
        id: st.matricule,
        label: st.nomPrenom,
        role: 'student',
        passwordHash: null
      });
    }

    const teachers = {};
    for (const ens of INITIAL_TEACHERS) {
      teachers[ens.id] = new AccountUser({
        id: ens.id,
        label: ens.fullName,
        role: 'teacher',
        ueCode: ens.ueCode,
        passwordHash: null
      });
    }

    const grades = {};
    for (const ue of UE_CATALOG) {
      grades[ue.code] = {};
      const sourceUe = INITIAL_GRADES_BY_UE[ue.code] || {};
      for (const st of INITIAL_STUDENTS) {
        grades[ue.code][st.matricule] = sourceUe[st.matricule] || {
          cc: null,
          ex: null,
          te: null,
          moy20: null,
          moy5: null,
          grade: '',
          credits: 0,
          decision: 'NV'
        };
      }
    }

    return { students, teachers, grades };
  }

  #commit() {
    this.#writeStorage(this.state);
  }

  #writeStorage(payload) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      if (err.name === 'QuotaExceededError') {
        throw new Error('Quota de stockage du navigateur atteint.');
      }
      throw new Error('Erreur lors de la sauvegarde locale.');
    }
  }
}