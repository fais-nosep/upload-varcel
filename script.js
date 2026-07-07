document.addEventListener('DOMContentLoaded', () => {
    // ================= State & Elements =================
    const loadingScreen = document.getElementById('loading-screen');
    const menuToggle = document.getElementById('menu-toggle');
    const navMenu = document.getElementById('nav-menu');
    const navLinks = document.querySelectorAll('nav a');
    const sections = document.querySelectorAll('.section');
    
    // Forms & Upload
    const btnMulaiUpload = document.getElementById('btn-mulai-upload');
    const uploadForm = document.getElementById('upload-form');
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const btnBrowse = document.getElementById('btn-browse');
    const fileNameDisplay = document.getElementById('file-name-display');
    const btnDeploy = document.getElementById('btn-deploy');
    
    // Status & Logs
    const deployStatusContainer = document.getElementById('deploy-status-container');
    const progressBar = document.getElementById('progress-bar');
    const deployLogs = document.getElementById('deploy-logs');
    
    // Results
    const resultCard = document.getElementById('result-card');
    const resProject = document.getElementById('res-project');
    const resUrl = document.getElementById('res-url');
    const btnCopyUrl = document.getElementById('btn-copy-url');
    const btnOpenWeb = document.getElementById('btn-open-web');
    const btnDeployAgain = document.getElementById('btn-deploy-again');
    
    // History & Settings
    const historyTbody = document.getElementById('history-tbody');
    const emptyHistory = document.getElementById('empty-history');
    const btnClearHistory = document.getElementById('btn-clear-history');
    const btnClearCache = document.getElementById('btn-clear-cache');

    let selectedFileBase64 = null;
    let deployedUrlTemp = '';

    // ================= Initialization =================
    setTimeout(() => {
        loadingScreen.style.opacity = '0';
        setTimeout(() => loadingScreen.style.display = 'none', 500);
    }, 1000);

    loadHistory();

    // ================= Navigation =================
    menuToggle.addEventListener('click', () => {
        navMenu.classList.toggle('show-nav');
    });

    function switchSection(targetId) {
        sections.forEach(sec => sec.classList.remove('active-section'));
        navLinks.forEach(link => link.classList.remove('active'));
        
        document.getElementById(targetId).classList.add('active-section');
        document.querySelector(`nav a[data-target="${targetId}"]`).classList.add('active');
        navMenu.classList.remove('show-nav');
        window.scrollTo(0, 0);
    }

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            switchSection(link.getAttribute('data-target'));
        });
    });

    btnMulaiUpload.addEventListener('click', () => switchSection('upload-section'));
    btnDeployAgain.addEventListener('click', () => {
        resultCard.classList.add('hidden');
        uploadForm.classList.remove('hidden');
        uploadForm.reset();
        fileNameDisplay.textContent = '';
        selectedFileBase64 = null;
        deployStatusContainer.classList.add('hidden');
        deployLogs.innerHTML = '<p class="log-info"><i class="fa-solid fa-circle-info"></i> Menunggu proses dimulai...</p>';
        progressBar.style.width = '0%';
    });

    // ================= Drag & Drop Logic =================
    btnBrowse.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', handleFileSelect);
    
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
    });

    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        if (files.length) {
            fileInput.files = files;
            handleFileSelect();
        }
    });

    function handleFileSelect() {
        const file = fileInput.files[0];
        if (!file) return;

        if (file.name !== 'index.html') {
            alert('Harap upload file bernama "index.html"');
            fileInput.value = '';
            fileNameDisplay.textContent = '';
            selectedFileBase64 = null;
            return;
        }

        fileNameDisplay.innerHTML = `<i class="fa-solid fa-check text-success"></i> File siap: ${file.name}`;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            // Mengambil pure base64 dengan membuang prefix data url
            selectedFileBase64 = e.target.result.split(',')[1]; 
        };
        reader.readAsDataURL(file);
    }

    // ================= Logger Helper =================
    function addLog(message, type = 'info') {
        const p = document.createElement('p');
        p.className = `log-${type}`;
        
        let icon = 'fa-circle-info';
        if(type === 'success') icon = 'fa-check';
        if(type === 'error') icon = 'fa-triangle-exclamation';
        
        p.innerHTML = `<i class="fa-solid ${icon}"></i> ${message}`;
        deployLogs.appendChild(p);
        deployLogs.scrollTop = deployLogs.scrollHeight;
    }

    // ================= Deploy Logic (Vercel API) =================
    uploadForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const token = document.getElementById('vercel-token').value.trim();
        const projectName = document.getElementById('project-name').value.trim().toLowerCase().replace(/\s+/g, '-');

        if (!selectedFileBase64) {
            alert('Silakan pilih atau drop file index.html terlebih dahulu.');
            return;
        }

        // Setup UI for deployment
        btnDeploy.disabled = true;
        btnDeploy.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memproses...';
        deployStatusContainer.classList.remove('hidden');
        deployLogs.innerHTML = '';
        progressBar.style.width = '10%';
        
        addLog('Memulai inisialisasi deploy...', 'info');

        const headers = {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        };

        try {
            progressBar.style.width = '30%';
            addLog(`Mengecek/Membuat project: ${projectName}...`, 'info');
            
            // 1. Create Project (Abaikan error jika project sudah ada)
            await fetch('https://api.vercel.com/v9/projects', {
                method: 'POST',
                headers: headers,
                body: JSON.stringify({ name: projectName })
            });
            
            progressBar.style.width = '60%';
            addLog('Project disiapkan. Memulai proses upload file...', 'info');

            // 2. Create Deployment
            const deployReq = await fetch('https://api.vercel.com/v13/deployments', {
                method: 'POST',
                headers: headers,
                body: JSON.stringify({
                    name: projectName,
                    files: [
                        {
                            file: 'index.html',
                            data: selectedFileBase64,
                            encoding: 'base64'
                        }
                    ],
                    projectSettings: {
                        framework: null
                    }
                })
            });

            const deployData = await deployReq.json();

            if (!deployReq.ok) {
                throw new Error(deployData.error?.message || 'Terjadi kesalahan saat deploy');
            }

            progressBar.style.width = '100%';
            addLog('File berhasil di-upload dan di-deploy!', 'success');
            
            const url = `https://${deployData.url || `${projectName}.vercel.app`}`;
            deployedUrlTemp = url;

            // Simpan Riwayat
            saveToHistory(projectName, url, 'Sukses');

            // Tampilkan Hasil
            setTimeout(() => {
                uploadForm.classList.add('hidden');
                resultCard.classList.remove('hidden');
                resProject.textContent = projectName;
                resUrl.textContent = url;
                resUrl.href = url;
                btnOpenWeb.href = url;
            }, 1000);

        } catch (error) {
            progressBar.style.background = 'var(--danger)';
            addLog(`Gagal: ${error.message}`, 'error');
            saveToHistory(projectName, '-', 'Gagal');
        } finally {
            btnDeploy.disabled = false;
            btnDeploy.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Mulai Deploy';
        }
    });

    // ================= Result Actions =================
    btnCopyUrl.addEventListener('click', () => {
        if (deployedUrlTemp) {
            navigator.clipboard.writeText(deployedUrlTemp)
                .then(() => {
                    const originalText = btnCopyUrl.innerHTML;
                    btnCopyUrl.innerHTML = '<i class="fa-solid fa-check"></i> Tersalin';
                    setTimeout(() => btnCopyUrl.innerHTML = originalText, 2000);
                })
                .catch(() => alert('Gagal menyalin URL'));
        }
    });

    // ================= History Logic =================
    function getHistory() {
        return JSON.parse(localStorage.getItem('vercelDeployHistory') || '[]');
    }

    function saveToHistory(project, url, status) {
        const history = getHistory();
        const now = new Date();
        const dateStr = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth()+1).toString().padStart(2, '0')}/${now.getFullYear()} ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        
        history.unshift({ project, url, date: dateStr, status });
        localStorage.setItem('vercelDeployHistory', JSON.stringify(history));
        loadHistory();
    }

    function loadHistory() {
        const history = getHistory();
        historyTbody.innerHTML = '';
        
        if (history.length === 0) {
            document.querySelector('.table-responsive').classList.add('hidden');
            emptyHistory.classList.remove('hidden');
            return;
        }

        document.querySelector('.table-responsive').classList.remove('hidden');
        emptyHistory.classList.add('hidden');

        history.forEach(item => {
            const tr = document.createElement('tr');
            
            const statusClass = item.status === 'Sukses' ? 'success' : 'error';
            const statusStyle = item.status === 'Sukses' ? 'color: var(--success)' : 'color: var(--danger)';
            
            const urlHtml = item.url !== '-' ? `<a href="${item.url}" target="_blank"><i class="fa-solid fa-link"></i> Kunjungi</a>` : '-';

            tr.innerHTML = `
                <td><strong>${item.project}</strong></td>
                <td>${urlHtml}</td>
                <td>${item.date}</td>
                <td style="${statusStyle}"><strong>${item.status}</strong></td>
            `;
            historyTbody.appendChild(tr);
        });
    }

    // ================= Settings Logic =================
    btnClearHistory.addEventListener('click', () => {
        if(confirm('Apakah Anda yakin ingin mereset semua riwayat deploy?')) {
            localStorage.removeItem('vercelDeployHistory');
            loadHistory();
            alert('Riwayat berhasil dihapus.');
        }
    });

    btnClearCache.addEventListener('click', () => {
        if(confirm('Hapus cache formulir (Token dan Nama Project)?')) {
            document.getElementById('upload-form').reset();
            alert('Cache formulir berhasil dihapus.');
        }
    });
});
