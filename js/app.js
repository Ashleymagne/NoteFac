import { NoteFacStore } from './noteFacStore.js';

class NoteFacApp {
  constructor() {
    this.store = new NoteFacStore();
    this.activeSpace = 'student';
    this.currentSession = null;

    this.authSection = document.getElementById('authSection');
    this.studentSection = document.getElementById('studentSection');
    this.teacherSection = document.getElementById('teacherSection');
    this.sessionBar = document.getElementById('sessionBar');
    this.sessionBadge = document.getElementById('sessionBadge');
    this.feedbackZone = document.getElementById('feedbackZone');

    this.studentForm = document.getElementById('studentLoginForm');
    this.teacherForm = document.getElementById('teacherLoginForm');
  }

  init() {
    this.#bindSpaceSwitch();
    this.#bindStudentAuth();
    this.#bindTeacherAuth();
    this.#bindTeacherSearch();
    this.#bindTeacherAddGradeForm();
    this.#bindTeacherTableActions();
    this.#bindSessionControls();
    this.#showAuthView();
  }

  #bindSpaceSwitch() {
    const btnStudent = document.getElementById('btnSpaceStudent');
    const btnTeacher = document.getElementById('btnSpaceTeacher');

    btnStudent.addEventListener('click', () => {
      this.activeSpace = 'student';
      btnStudent.classList.add('active');
      btnTeacher.classList.remove('active');
      this.studentForm.classList.remove('d-none');
      this.teacherForm.classList.add('d-none');
      this.#clearFeedback();
    });

    btnTeacher.addEventListener('click', () => {
      this.activeSpace = 'teacher';
      btnTeacher.classList.add('active');
      btnStudent.classList.remove('active');
      this.teacherForm.classList.remove('d-none');
      this.studentForm.classList.add('d-none');
      this.#clearFeedback();
    });
  }

  #bindStudentAuth() {
    const matInput = document.getElementById('studentMatricule');
    const pwdInput = document.getElementById('studentPassword');
    const confirmInput = document.getElementById('studentPasswordConfirm');
    const confirmGroup = document.getElementById('studentConfirmGroup');
    const hint = document.getElementById('studentPwdHint');

    const syncMode = () => {
      const student = this.store.getStudent(matInput.value);
      const needsSetup = Boolean(student && !student.hasPassword());
      confirmGroup.classList.toggle('d-none', !needsSetup);
      confirmInput.required = needsSetup;
      hint.textContent = needsSetup
        ? `Compte ${student.label} : définissez le mot de passe de votre choix (4 car. min.).`
        : 'Saisissez votre matricule et votre mot de passe.';
    };

    matInput.addEventListener('input', syncMode);

    this.studentForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.#clearFeedback();

      const matricule = matInput.value.trim();
      const pwd = pwdInput.value;
      const confirmPwd = confirmInput.value;

      const student = this.store.getStudent(matricule);
      if (!student) {
        this.#showAlert('Matricule introuvable dans la liste des étudiants de la classe.', 'danger');
        return;
      }

      if (pwd.trim().length < 4) {
        this.#showAlert('Le mot de passe doit contenir au moins 4 caractères.', 'danger');
        return;
      }

      try {
        if (!student.hasPassword()) {
          if (pwd !== confirmPwd) {
            this.#showAlert('Les mots de passe ne correspondent pas.', 'danger');
            return;
          }
          this.store.setUserPassword('student', student.id, pwd);
          this.#showAlert('Votre mot de passe personnel a été enregistré.', 'success');
        } else if (!student.verifyPassword(pwd)) {
          this.#showAlert('Mot de passe incorrect.', 'danger');
          return;
        }

        this.currentSession = { role: 'student', user: this.store.getStudent(student.id) };
        this.studentForm.reset();
        syncMode();
        this.#openStudentSpace();
      } catch (err) {
        this.#showAlert(err.message, 'danger');
      }
    });
  }

  #bindTeacherAuth() {
    const idInput = document.getElementById('teacherIdentifier');
    const pwdInput = document.getElementById('teacherPassword');
    const confirmInput = document.getElementById('teacherPasswordConfirm');
    const confirmGroup = document.getElementById('teacherConfirmGroup');
    const hint = document.getElementById('teacherPwdHint');

    const syncMode = () => {
      const teacher = this.store.getTeacher(idInput.value);
      const needsSetup = Boolean(teacher && !teacher.hasPassword());
      confirmGroup.classList.toggle('d-none', !needsSetup);
      confirmInput.required = needsSetup;
      hint.textContent = needsSetup
        ? `Première connexion de ${teacher.label} : choisissez votre mot de passe (4 car. min.).`
        : 'Saisissez votre identifiant enseignant et votre mot de passe.';
    };

    idInput.addEventListener('input', syncMode);

    this.teacherForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.#clearFeedback();

      const identifiant = idInput.value.trim().toUpperCase();
      const pwd = pwdInput.value;
      const confirmPwd = confirmInput.value;

      const teacher = this.store.getTeacher(identifiant);
      if (!teacher) {
        this.#showAlert('Identifiant enseignant inconnu (vérifiez ENS-INF315 à ENS-INF365).', 'danger');
        return;
      }

      if (pwd.trim().length < 4) {
        this.#showAlert('Le mot de passe doit contenir au moins 4 caractères.', 'danger');
        return;
      }

      try {
        if (!teacher.hasPassword()) {
          if (pwd !== confirmPwd) {
            this.#showAlert('Les mots de passe ne correspondent pas.', 'danger');
            return;
          }
          this.store.setUserPassword('teacher', teacher.id, pwd);
          this.#showAlert('Votre mot de passe enseignant a été enregistré.', 'success');
        } else if (!teacher.verifyPassword(pwd)) {
          this.#showAlert('Mot de passe incorrect.', 'danger');
          return;
        }

        this.currentSession = { role: 'teacher', user: this.store.getTeacher(teacher.id) };
        this.teacherForm.reset();
        syncMode();
        this.#openTeacherSpace();
      } catch (err) {
        this.#showAlert(err.message, 'danger');
      }
    });
  }

  #openStudentSpace() {
    const { user } = this.currentSession;
    this.authSection.classList.add('d-none');
    this.teacherSection.classList.add('d-none');
    this.studentSection.classList.remove('d-none');

    this.sessionBar.classList.remove('d-none');
    this.sessionBar.classList.add('d-flex');
    this.sessionBadge.className = 'badge rounded-pill px-3 py-2 bg-soft-green text-success-dark';
    this.sessionBadge.textContent = `Étudiant • ${user.id}`;

    document.getElementById('studentFullName').textContent = user.label;
    document.getElementById('studentMetaInfo').textContent = `Matricule : ${user.id} — Relevé individuel L3 Informatique`;

    const transcript = this.store.getStudentTranscript(user.id);
    const tbody = document.getElementById('studentGradesBody');
    tbody.innerHTML = transcript.map((item) => {
      const r = item.record;
      const decClass = r.decision === 'VA' ? 'badge-va' : 'badge-nv';
      return `
        <tr>
          <td class="fw-semibold text-success-dark">${this.#esc(item.ueCode)}</td>
          <td>${this.#esc(item.ueTitle)}</td>
          <td class="text-center">${this.#fmtNum(r.cc)}</td>
          <td class="text-center">${this.#fmtNum(r.ex)}</td>
          <td class="text-center">${this.#fmtNum(r.te)}</td>
          <td class="text-center fw-semibold">${this.#fmtNum(r.moy20)}</td>
          <td class="text-center">${this.#fmtNum(r.moy5)}</td>
          <td class="text-center">${this.#esc(r.grade || '—')}</td>
          <td class="text-center">${this.#fmtNum(r.credits)}</td>
          <td class="text-center"><span class="badge ${decClass}">${this.#esc(r.decision)}</span></td>
        </tr>
      `;
    }).join('');
  }

  #openTeacherSpace() {
    const { user } = this.currentSession;
    const ueInfo = this.store.getUeInfo(user.ueCode);

    this.authSection.classList.add('d-none');
    this.studentSection.classList.add('d-none');
    this.teacherSection.classList.remove('d-none');

    this.sessionBar.classList.remove('d-none');
    this.sessionBar.classList.add('d-flex');
    this.sessionBadge.className = 'badge rounded-pill px-3 py-2 bg-teal-soft text-teal-dark';
    this.sessionBadge.textContent = `${user.id} • ${user.ueCode}`;

    document.getElementById('teacherUeBadge').textContent = `${ueInfo.code} (${ueInfo.credits} crédits)`;
    document.getElementById('teacherHeaderTitle').textContent = `${user.label} — ${ueInfo.title}`;
    document.getElementById('teacherSearchInput').value = '';

    this.#renderTeacherRoster('');
  }

  #bindTeacherSearch() {
    document.getElementById('teacherSearchInput').addEventListener('input', (e) => {
      if (!this.currentSession || this.currentSession.role !== 'teacher') return;
      this.#renderTeacherRoster(e.target.value);
    });
  }

  #bindTeacherAddGradeForm() {
    const form = document.getElementById('teacherAddGradeForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.#clearFeedback();

      if (!this.currentSession || this.currentSession.role !== 'teacher') return;

      const matricule = document.getElementById('newStudentMatricule').value.trim();
      const nomPrenom = document.getElementById('newStudentName').value.trim();
      const cc = document.getElementById('newGradeCc').value;
      const ex = document.getElementById('newGradeEx').value;
      const te = document.getElementById('newGradeTe').value;

      try {
        const existedBefore = Boolean(this.store.getStudent(matricule));
        this.store.upsertStudentAndGrade(this.currentSession.user.ueCode, {
          matricule,
          nomPrenom,
          cc,
          ex,
          te
        });

        form.reset();
        this.#renderTeacherRoster(document.getElementById('teacherSearchInput').value);

        const msg = existedBefore
          ? `Note enregistrée pour l'étudiant ${matricule}.`
          : `Étudiant ${matricule} ajouté et note enregistrée dans ${this.currentSession.user.ueCode}.`;
        this.#showAlert(msg, 'success');
      } catch (err) {
        this.#showAlert(err.message, 'danger');
      }
    });
  }

  #renderTeacherRoster(filterText) {
    const { user } = this.currentSession;
    const query = filterText.trim().toLowerCase();
    const roster = this.store.getUeRoster(user.ueCode).filter((row) => {
      if (!query) return true;
      return row.matricule.toLowerCase().includes(query) || row.nomPrenom.toLowerCase().includes(query);
    });

    const tbody = document.getElementById('teacherGradesBody');
    tbody.innerHTML = roster.map((row) => {
      const r = row.record;
      const decClass = r.decision === 'VA' ? 'badge-va' : 'badge-nv';
      return `
        <tr data-matricule="${this.#esc(row.matricule)}">
          <td class="fw-semibold small">${this.#esc(row.matricule)}</td>
          <td class="small">${this.#esc(row.nomPrenom)}</td>
          <td class="text-center">
            <input type="number" step="0.01" min="0" max="20" class="form-control form-control-sm grade-input" data-field="cc" value="${r.cc ?? ''}">
          </td>
          <td class="text-center">
            <input type="number" step="0.01" min="0" max="20" class="form-control form-control-sm grade-input" data-field="ex" value="${r.ex ?? ''}">
          </td>
          <td class="text-center">
            <input type="number" step="0.01" min="0" max="20" class="form-control form-control-sm grade-input" data-field="te" value="${r.te ?? ''}">
          </td>
          <td class="text-center fw-semibold small" data-col="moy20">${this.#fmtNum(r.moy20)}</td>
          <td class="text-center small" data-col="moy5">${this.#fmtNum(r.moy5)}</td>
          <td class="text-center small" data-col="grade">${this.#esc(r.grade || '—')}</td>
          <td class="text-center small" data-col="credits">${this.#fmtNum(r.credits)}</td>
          <td class="text-center" data-col="decision"><span class="badge ${decClass}">${this.#esc(r.decision)}</span></td>
          <td class="text-center">
            <button type="button" class="btn btn-success btn-sm" data-action="save-grade">Enregistrer</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  #bindTeacherTableActions() {
    document.getElementById('teacherGradesBody').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="save-grade"]');
      if (!btn || !this.currentSession || this.currentSession.role !== 'teacher') return;

      const rowEl = btn.closest('tr');
      const matricule = rowEl.dataset.matricule;
      const cc = rowEl.querySelector('[data-field="cc"]').value;
      const ex = rowEl.querySelector('[data-field="ex"]').value;
      const te = rowEl.querySelector('[data-field="te"]').value;

      try {
        const updated = this.store.saveUeGrade(this.currentSession.user.ueCode, matricule, { cc, ex, te });
        const decClass = updated.decision === 'VA' ? 'badge-va' : 'badge-nv';

        rowEl.querySelector('[data-col="moy20"]').textContent = this.#fmtNum(updated.moy20);
        rowEl.querySelector('[data-col="moy5"]').textContent = this.#fmtNum(updated.moy5);
        rowEl.querySelector('[data-col="grade"]').textContent = updated.grade || '—';
        rowEl.querySelector('[data-col="credits"]').textContent = this.#fmtNum(updated.credits);
        rowEl.querySelector('[data-col="decision"]').innerHTML = `<span class="badge ${decClass}">${this.#esc(updated.decision)}</span>`;

        this.#showAlert(`Notes mises à jour pour le matricule ${matricule}.`, 'success');
      } catch (err) {
        this.#showAlert(err.message, 'danger');
      }
    });
  }

  #bindSessionControls() {
    const logout = () => {
      this.currentSession = null;
      this.sessionBar.classList.add('d-none');
      this.sessionBar.classList.remove('d-flex');
      this.#showAuthView();
    };

    document.getElementById('btnLogout').addEventListener('click', logout);
    document.getElementById('brandHomeLink').addEventListener('click', (e) => {
      e.preventDefault();
      if (this.currentSession) logout();
    });
  }

  #showAuthView() {
    this.studentSection.classList.add('d-none');
    this.teacherSection.classList.add('d-none');
    this.authSection.classList.remove('d-none');
  }

  #fmtNum(val) {
    if (val === null || val === undefined || val === '') return '—';
    return Number(val).toFixed(2);
  }

  #showAlert(message, type) {
    this.feedbackZone.innerHTML = `
      <div class="alert alert-${type} alert-dismissible fade show" role="alert">
        ${this.#esc(message)}
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fermer"></button>
      </div>
    `;
  }

  #clearFeedback() {
    this.feedbackZone.innerHTML = '';
  }

  #esc(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new NoteFacApp().init();
});