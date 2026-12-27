'use strict';

// ==================================================
// 1. VARIABEL GLOBAL
// ==================================================

let layerKelurahan = null;
let layerKecamatan = null;
let layerRumahSakit = null;
let layerPuskesmas = null;
let layerKlinik = null;
let layerLongsor = null;
let layerFasilitasEksternal = null;

// VARIABEL DATA NONSPASIAL PENDIDIKAN
let dataPendidikan = [];

let markerLokasi = null;
let lingkaranLokasi = null;
let markerGeocoding = null;

let markerAwal = null;
let markerTujuan = null;
let garisRute = null;

let dataBatasAlor = null;

const penyimpananDataP15 = {};


// DATA LONGSOR KABUPATEN ALOR
// Kuneman: koordinat berdasarkan laporan kejadian.
// Welai Selatan: titik perkiraan pusat wilayah desa.

let DATA_LONGSOR_ALOR = [
    {
        id: 1,
        desa: 'Kuneman',
        kecamatan: 'Alor Selatan',
        tanggal: '12 Mei 2023',
        jenis: 'Tanah longsor',
        penyebab: 'Belum tersedia',
        latitude: -8.303838,
        longitude: 124.569882,
        tipeKoordinat: 'Koordinat lokasi berdasarkan laporan kejadian',
        sumber: 'Laporan kejadian tanah longsor'
    },
    {
        id: 2,
        desa: 'Welai Selatan',
        kecamatan: 'Alor Tengah Utara',
        tanggal: 'April 2021',
        jenis: 'Tanah longsor',
        penyebab: 'Belum tersedia',
        latitude: null,
        longitude: null,
        tipeKoordinat: 'Perkiraan pusat wilayah desa',
        sumber: 'Laporan kejadian tanah longsor'
    }
];

const sumberDataP15 = {
    kecamatan: {
        nama: 'Data Kecamatan',
        file: 'data/kecamatan.geojson'
    },
    kelurahan: {
        nama: 'Data Kelurahan',
        file: 'data/kelurahan.geojson'
    },
    rumah_sakit: {
        nama: 'Data Rumah Sakit',
        file: 'data/rumah_sakit.geojson'
    },
    puskesmas: {
        nama: 'Data Puskesmas',
        file: 'data/puskesmas.geojson'
    },
    klinik: {
        nama: 'Data Klinik',
        file: 'data/klinik.geojson'
    }
};

// ==================================================
// 2. MEMBUAT PETA KABUPATEN ALOR
// ==================================================

const map = L.map('map').setView([-8.3, 124.5], 9);

L.tileLayer(
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
    }
).addTo(map);

L.control.scale({
    imperial: false
}).addTo(map);

const layerRute = L.layerGroup().addTo(map);

// Layer longsor langsung tersedia di peta.
layerLongsor = L.layerGroup().addTo(map);

// ==================================================
// 3. FUNGSI BANTUAN
// ==================================================

function amanHTML(teks) {
    return String(teks ?? '-').replace(/[&<>"']/g, function(c) {
        return {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[c];
    });
}

function buatPopup(feature) {
    return Object.entries(feature.properties || {})
        .map(([kolom, nilai]) =>
            `<b>${amanHTML(kolom)}</b>: ${amanHTML(nilai)}`
        )
        .join('<br>');
}

async function ambilGeoJSON(url) {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(
            'Gagal membaca ' + url +
            ' (HTTP ' + response.status + ')'
        );
    }

    const data = await response.json();

    if (
        !data ||
        data.type !== 'FeatureCollection' ||
        !Array.isArray(data.features)
    ) {
        throw new Error('Format GeoJSON tidak valid: ' + url);
    }

    return data;
}

function tampilkanStatus(id, pesan) {
    const elemen = document.getElementById(id);

    if (elemen) {
        elemen.textContent = pesan;
    }
}

function normalisasiNama(teks) {
    return String(teks || '')
        .replace(/^(desa|kelurahan)\s+/i, '')
        .trim()
        .toLowerCase();
}

async function bacaDataPendidikan() {
    try {
        const response = await fetch('data/pendidikan.json');

        if (!response.ok) {
            throw new Error('File pendidikan.json tidak ditemukan.');
        }

        const data = await response.json();

        if (
            !data ||
            !Array.isArray(data.data_pendidikan) ||
            !data.rekap_smp_kabupaten
        ) {
            throw new Error('Struktur pendidikan.json tidak sesuai.');
        }

        dataPendidikan = data;

        console.log('Data pendidikan berhasil dimuat:', dataPendidikan);

    } catch (error) {
        console.error('Gagal membaca data pendidikan:', error);
        dataPendidikan = null;
    }
}
// ==================================================
// FUNGSI PENCARIAN DATA PENDIDIKAN
// ==================================================

function cariDataPendidikan(namaKecamatan, jenjang) {

    if (!dataPendidikan || !Array.isArray(dataPendidikan.data_pendidikan)) {
        return null;
    }

    const namaCari = normalisasiNama(namaKecamatan);

    const dataKecamatan = dataPendidikan.data_pendidikan.find(function(item) {
        return normalisasiNama(item.kecamatan) === namaCari;
    });

    if (!dataKecamatan) {
        return null;
    }

    return dataKecamatan[jenjang] || null;
}
// ==================================================
// MENAMPILKAN DATA PENDIDIKAN
// ==================================================

function tampilkanDataPendidikan() {

    const pilihan = document.getElementById('pilihKecamatanPendidikan');
    const hasil = document.getElementById('hasilPendidikan');

    if (!pilihan || !hasil) {
        return;
    }

    const namaKecamatan = pilihan.value;

    if (!namaKecamatan) {
        hasil.textContent = 'Silakan pilih kecamatan terlebih dahulu.';
        return;
    }

    if (!dataPendidikan || !Array.isArray(dataPendidikan.data_pendidikan)) {
        hasil.textContent = 'Data pendidikan belum berhasil dimuat.';
        return;
    }

    const dataSD = cariDataPendidikan(namaKecamatan, 'SD');
    const dataSMA = cariDataPendidikan(namaKecamatan, 'SMA');

    const rekapSMP = dataPendidikan.rekap_smp_kabupaten;

    function tampilkanJenjang(nama, data) {

        if (!data) {
            return `
                <h4>${nama}</h4>
                <p>Data belum tersedia.</p>
            `;
        }

        return `
            <h4>${nama}</h4>
            Jumlah sekolah: ${amanHTML(data.jumlah_sekolah ?? '-')}<br>
            Jumlah guru: ${amanHTML(data.jumlah_guru ?? '-')}<br>
            Jumlah siswa: ${amanHTML(data.jumlah_siswa ?? '-')}<br>
        `;
    }

    hasil.innerHTML = `
        <hr>
        <b>DATA PENDIDIKAN</b>
        <p><b>Kecamatan:</b> ${amanHTML(namaKecamatan)}</p>

        ${tampilkanJenjang('SEKOLAH DASAR (SD)', dataSD)}

        <hr>

        <h4>SEKOLAH MENENGAH PERTAMA (SMP)</h4>
        <p>Rekap tingkat Kabupaten Alor:</p>
        Jumlah sekolah: ${amanHTML(rekapSMP.jumlah_sekolah ?? '-')}<br>
        Jumlah guru: ${amanHTML(rekapSMP.jumlah_guru ?? '-')}<br>
        Jumlah siswa: ${amanHTML(rekapSMP.jumlah_siswa ?? '-')}<br>

        <hr>

        ${tampilkanJenjang('SEKOLAH MENENGAH ATAS (SMA)', dataSMA)}
    `;
}



// ==================================================
// 3A. PENCARIAN DESA DAN KECAMATAN BERDASARKAN TITIK
// ==================================================

// Memeriksa apakah titik berada di dalam polygon.
function titikDalamRing(lon, lat, ring) {
    let diDalam = false;

    for (
        let i = 0, j = ring.length - 1;
        i < ring.length;
        j = i++
    ) {
        const xi = ring[i][0];
        const yi = ring[i][1];
        const xj = ring[j][0];
        const yj = ring[j][1];

        // Memeriksa apakah titik tepat berada pada garis polygon.
        const cross =
            (lon - xi) * (yj - yi) -
            (lat - yi) * (xj - xi);

        if (
            Math.abs(cross) < 1e-10 &&
            lon >= Math.min(xi, xj) - 1e-10 &&
            lon <= Math.max(xi, xj) + 1e-10 &&
            lat >= Math.min(yi, yj) - 1e-10 &&
            lat <= Math.max(yi, yj) + 1e-10
        ) {
            return true;
        }

        const memotong =
            ((yi > lat) !== (yj > lat)) &&
            (lon < (xj - xi) * (lat - yi) /
                (yj - yi) + xi);

        if (memotong) {
            diDalam = !diDalam;
        }
    }

    return diDalam;
}

// Memeriksa polygon termasuk lubang (holes).
function titikDalamPolygon(lon, lat, rings) {
    if (!rings || rings.length === 0) {
        return false;
    }

    // Harus berada di dalam ring utama.
    if (!titikDalamRing(lon, lat, rings[0])) {
        return false;
    }

    // Tidak boleh berada di dalam lubang polygon.
    for (let i = 1; i < rings.length; i++) {
        if (titikDalamRing(lon, lat, rings[i])) {
            return false;
        }
    }

    return true;
}

// Memeriksa Polygon dan MultiPolygon.
function geometriMengandungTitik(geometry, lon, lat) {
    if (!geometry) return false;

    if (geometry.type === 'Polygon') {
        return titikDalamPolygon(
            lon,
            lat,
            geometry.coordinates
        );
    }

    if (geometry.type === 'MultiPolygon') {
        return geometry.coordinates.some(function(polygon) {
            return titikDalamPolygon(lon, lat, polygon);
        });
    }

    return false;
}

// Mencari desa dan kecamatan berdasarkan koordinat.
function cariWilayahAdministrasi(lat, lon, dataWilayah) {
    if (!dataWilayah || !Array.isArray(dataWilayah.features)) {
        return null;
    }

    for (const feature of dataWilayah.features) {
        if (
            geometriMengandungTitik(
                feature.geometry,
                lon,
                lat
            )
        ) {
            const p = feature.properties || {};

            return {
                desa:
                    p.nama_kelurahan ||
                    p.nama_desa ||
                    p.desa ||
                    p.kelurahan ||
                    '-',

                kecamatan:
                    p.nama_kecamatan ||
                    p.kecamatan ||
                    p.kec ||
                    '-',

                sumber: 'GeoJSON Batas Desa/Kelurahan'
            };
        }
    }

    return null;
}
function buatInformasiFaskes(feature, latlng, jenis, dataWilayah) {
    const p = feature.properties || {};

    const wilayah = cariWilayahAdministrasi(
        latlng.lat,
        latlng.lng,
        dataWilayah
    );

    return {
        nama:
            p.nama_fasilitas ||
            p.nama ||
            p.name ||
            '-',

        jenis:
            p.jenis_fasilitas ||
            p.jenis ||
            jenis,

        desa:
            wilayah?.desa ||
            p.desa_kelurahan ||
            p.nama_kelurahan ||
            p.nama_desa ||
            p.desa ||
            '-',

        kecamatan:
            wilayah?.kecamatan ||
            p.nama_kecamatan ||
            p.kecamatan ||
            '-',

        latitude: latlng.lat,
        longitude: latlng.lng
    };
}


// MEMBUAT POPUP FASILITAS KESEHATAN
function buatPopupFaskes(informasi) {
    return `
        <div>
            <b>INFORMASI FASILITAS KESEHATAN</b>
            <hr>

            <b>Nama fasilitas:</b>
            ${amanHTML(informasi.nama)}<br>

            <b>Jenis fasilitas:</b>
            ${amanHTML(informasi.jenis)}<br>

            <b>Desa/Kelurahan:</b>
            ${amanHTML(informasi.desa)}<br>

            <b>Kecamatan:</b>
            ${amanHTML(informasi.kecamatan)}<br>

            <b>Kabupaten:</b> Alor<br>

            <hr>

            <small>
                Latitude: ${informasi.latitude.toFixed(6)}<br>
                Longitude: ${informasi.longitude.toFixed(6)}
            </small>
        </div>
    `;
}


// ==================================================
// 4. MEMBUAT LAYER FASILITAS KESEHATAN
// ==================================================

function buatLayerFasilitas(data, warna, jenis, dataWilayah) {
    return L.geoJSON(data, {
        pointToLayer: function(feature, latlng) {
            return L.circleMarker(latlng, {
                radius: 8,
                fillColor: warna,
                color: '#ffffff',
                weight: 2,
                opacity: 1,
                fillOpacity: 0.9
            });
        },

        onEachFeature: function(feature, layer) {
            const latlng = layer.getLatLng();

            const informasi = buatInformasiFaskes(
                feature,
                latlng,
                jenis,
                dataWilayah
            );

            layer.bindPopup(
                buatPopupFaskes(informasi)
            );

            layer.bindTooltip(
                amanHTML(informasi.nama),
                {
                    direction: 'top'
                }
            );
        }
    });
}


// ==================================================
// 5. MEMBACA DAN MENAMPILKAN DATA GEOJSON
// ==================================================

async function tampilkanData() {
    try {
       await bacaDataPendidikan();
        // Membaca seluruh data GeoJSON secara bersamaan.
        const [
            dataKecamatan,
            dataKelurahan,
            dataRS,
            dataPuskesmas,
            dataKlinik
        ] = await Promise.all([            ambilGeoJSON('data/kecamatan.geojson'),
            ambilGeoJSON('data/kelurahan.geojson'),
            ambilGeoJSON('data/rumah_sakit.geojson'),
            ambilGeoJSON('data/puskesmas.geojson'),
            ambilGeoJSON('data/klinik.geojson')
        ]);

        // Menyimpan data batas wilayah.
        dataBatasAlor = dataKecamatan;

        // Menyimpan data untuk kebutuhan Pertemuan 15.
        Object.assign(penyimpananDataP15, {
            kecamatan: dataKecamatan,
            kelurahan: dataKelurahan,
            rumah_sakit: dataRS,
            puskesmas: dataPuskesmas,
            klinik: dataKlinik
        });

        dataBatasAlor = dataKecamatan;

        // BATAS KECAMATAN
        layerKecamatan = L.geoJSON(dataKecamatan, {
            style: {
                color: 'red',
                weight: 2,
                fillOpacity: 0
            },

            onEachFeature: function(feature, layer) {
                layer.bindPopup(buatPopup(feature));
            }
        }).addTo(map);

        // BATAS DESA / KELURAHAN
        layerKelurahan = L.geoJSON(dataKelurahan, {
            style: function(feature) {
                const p = feature.properties || {};
                const luas = parseFloat(p.luas_ha);

                let warna;

                if (isNaN(luas)) {
                    warna = '#cccccc';
                } else if (luas < 100) {
                    warna = '#ffffb2';
                } else if (luas < 300) {
                    warna = '#fecc5c';
                } else if (luas < 1000) {
                    warna = '#fd8d3c';
                } else {
                    warna = '#e31a1c';
                }

                return {
                    color: '#333333',
                    weight: 1,
                    fillColor: warna,
                    fillOpacity: 0.7
                };
            },

            onEachFeature: function(feature, layer) {
                const p = feature.properties || {};
                const nama = p.nama_kelurahan || '-';
               const pendidikanSD = cariDataPendidikan(p.nama_kecamatan, 'SD');
const pendidikanSMP = cariDataPendidikan(p.nama_kecamatan, 'SMP');
const pendidikanSMA = cariDataPendidikan(p.nama_kecamatan, 'SMA');

                layer.bindPopup(`
                    <b>INFORMASI WILAYAH</b><br>
                    Desa/Kelurahan: ${amanHTML(nama)}<br>
                    Kecamatan: ${amanHTML(p.nama_kecamatan)}<br>
                    Luas: ${amanHTML(p.luas_ha)} ha
<hr>
<b>DATA PENDIDIKAN KECAMATAN</b><br>

<b>SD</b><br>
Jumlah sekolah: ${amanHTML(pendidikanSD?.jumlah_sekolah ?? 'Belum tersedia')}<br>
Jumlah guru: ${amanHTML(pendidikanSD?.jumlah_guru ?? 'Belum tersedia')}<br>
Jumlah siswa: ${amanHTML(pendidikanSD?.jumlah_siswa ?? 'Belum tersedia')}<br>

<b>SMP</b><br>
Jumlah sekolah: ${amanHTML(pendidikanSMP?.jumlah_sekolah ?? 'Belum tersedia')}<br>
Jumlah guru: ${amanHTML(pendidikanSMP?.jumlah_guru ?? 'Belum tersedia')}<br>
Jumlah siswa: ${amanHTML(pendidikanSMP?.jumlah_siswa ?? 'Belum tersedia')}<br>

<b>SMA</b><br>
Jumlah sekolah: ${amanHTML(pendidikanSMA?.jumlah_sekolah ?? 'Belum tersedia')}<br>
Jumlah guru: ${amanHTML(pendidikanSMA?.jumlah_guru ?? 'Belum tersedia')}<br>
Jumlah siswa: ${amanHTML(pendidikanSMA?.jumlah_siswa ?? 'Belum tersedia')}<br>
                `);

                layer.bindTooltip(amanHTML(nama), {
                    sticky: true
                });

                layer.on('mouseover', function() {
                    layer.setStyle({
                        weight: 3,
                        color: 'black',
                        fillOpacity: 0.9
                    });
                });

                layer.on('mouseout', function() {
                    layerKelurahan.resetStyle(layer);
                });
            }
        }).addTo(map);

// FASILITAS KESEHATAN
// Pencocokan titik menggunakan GeoJSON batas desa.

layerRumahSakit = buatLayerFasilitas(
    dataRS,
    '#e53935',
    'Rumah Sakit',
    dataKelurahan
);

layerPuskesmas = buatLayerFasilitas(
    dataPuskesmas,
    '#1976d2',
    'Puskesmas',
    dataKelurahan
);

layerKlinik = buatLayerFasilitas(
    dataKlinik,
    '#2e9d50',
    'Klinik',
    dataKelurahan
);


        layerRumahSakit.addTo(map);
        layerPuskesmas.addTo(map);
        layerKlinik.addTo(map);

        // KONTROL LAYER
        const overlayMaps = {
            'Batas Kecamatan': layerKecamatan,
            'Batas Desa/Kelurahan': layerKelurahan,
            'Rumah Sakit': layerRumahSakit,
            'Puskesmas': layerPuskesmas,
            'Klinik': layerKlinik,
            'Tanah Longsor': layerLongsor
        };

        L.control.layers(null, overlayMaps, {
            collapsed: false,
            position: 'topright'
        }).addTo(map);

        // LEGENDA
        const legend = L.control({
            position: 'bottomright'
        });

        legend.onAdd = function() {
            const div = L.DomUtil.create('div', 'info legend');

            div.style.background = 'white';
            div.style.padding = '10px';
            div.style.border = '1px solid #999';
            div.style.borderRadius = '5px';
            div.style.lineHeight = '22px';

            div.innerHTML = `
                <strong>Legenda Luas Wilayah</strong><br>
                <span style="color:#ffffb2">■</span>
                Kurang dari 100 ha<br>
                <span style="color:#fecc5c">■</span>
                100 - 300 ha<br>
                <span style="color:#fd8d3c">■</span>
                300 - 1.000 ha<br>
                <span style="color:#e31a1c">■</span>
                Lebih dari 1.000 ha<br>
                <span style="color:#cccccc">■</span>
                Tidak ada data
                <hr>
                <strong>Fasilitas Kesehatan</strong><br>
                <span style="color:#e53935">●</span>
                Rumah Sakit<br>
                <span style="color:#1976d2">●</span>
                Puskesmas<br>
                <span style="color:#2e9d50">●</span>
                Klinik<br>
                <span style="color:#ba68c8">●</span>
                Fasilitas Online<br>
                <span style="color:#ff5722">●</span>
                Tanah Longsor
            `;

            return div;
        };

        legend.addTo(map);

        // ZOOM KE KABUPATEN ALOR
        if (layerKecamatan.getLayers().length > 0) {
            map.fitBounds(layerKecamatan.getBounds());
        }

        // INFORMASI DATA
        console.log('Jumlah Kecamatan:', dataKecamatan.features.length);
        console.log('Jumlah Kelurahan:', dataKelurahan.features.length);
        console.log('Jumlah Rumah Sakit:', dataRS.features.length);
        console.log('Jumlah Puskesmas:', dataPuskesmas.features.length);
        console.log('Jumlah Klinik:', dataKlinik.features.length);

        Object.assign(penyimpananDataP15, {
            kecamatan: dataKecamatan,
            kelurahan: dataKelurahan,
            rumah_sakit: dataRS,
            puskesmas: dataPuskesmas,
            klinik: dataKlinik
        });

        console.log('Semua data GeoJSON berhasil dimuat!');

    } catch (error) {
        console.error('Gagal memuat GeoJSON:', error);

        alert(
            'Data peta gagal dimuat. Periksa folder data dan nama file GeoJSON. ' +
            error.message
        );
    }
}

tampilkanData();

// ==================================================
// 6. PENCARIAN DESA / KELURAHAN
// ==================================================

function cariWilayah() {
    const input = document.getElementById('searchInput');

    if (!input) {
        alert('Elemen searchInput tidak ditemukan.');
        return;
    }

    const kataKunci = input.value.toLowerCase().trim();

    if (!kataKunci) {
        alert('Masukkan nama desa atau kelurahan!');
        return;
    }

    if (!layerKelurahan) {
        alert('Data kelurahan belum selesai dimuat!');
        return;
    }

    let ditemukan = false;

    layerKelurahan.eachLayer(function(layer) {
        const p = layer.feature.properties || {};
        const nama = String(p.nama_kelurahan || '').toLowerCase();

        if (nama.includes(kataKunci)) {
            map.fitBounds(layer.getBounds());
            layer.openPopup();
            ditemukan = true;
        }
    });

    if (!ditemukan) {
        alert('Wilayah tidak ditemukan!');
    }
}

// ==================================================
// 7. RESET PETA
// ==================================================

function resetPeta() {
    if (layerKecamatan && layerKecamatan.getLayers().length > 0) {
        map.fitBounds(layerKecamatan.getBounds());
    }

    map.closePopup();

    const search = document.getElementById('searchInput');
    const address = document.getElementById('addressInput');

    if (search) search.value = '';
    if (address) address.value = '';

    if (markerLokasi) {
        map.removeLayer(markerLokasi);
        markerLokasi = null;
    }

    if (lingkaranLokasi) {
        map.removeLayer(lingkaranLokasi);
        lingkaranLokasi = null;
    }

    if (markerGeocoding) {
        map.removeLayer(markerGeocoding);
        markerGeocoding = null;
    }

    hapusRute();
}

// ==================================================
// 8. GEOLOCATION
// ==================================================

function lokasiSaya() {
    if (!navigator.geolocation) {
        alert('Browser tidak mendukung Geolocation!');
        return;
    }

    navigator.geolocation.getCurrentPosition(
        function(position) {
            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;
            const akurasi = position.coords.accuracy;

            const koordinat = [latitude, longitude];

            map.setView(koordinat, 16);

            if (markerLokasi) {
                map.removeLayer(markerLokasi);
            }

            if (lingkaranLokasi) {
                map.removeLayer(lingkaranLokasi);
            }

            markerLokasi = L.marker(koordinat).addTo(map);

            markerLokasi.bindPopup(`
                <b>LOKASI SAYA</b><br>
                Latitude: ${latitude.toFixed(6)}<br>
                Longitude: ${longitude.toFixed(6)}<br>
                Akurasi: ${Math.round(akurasi)} meter
            `).openPopup();

            lingkaranLokasi = L.circle(koordinat, {
                radius: akurasi,
                color: 'blue',
                fillColor: '#3388ff',
                fillOpacity: 0.15
            }).addTo(map);
        },

        function(error) {
            const pesan = {
                1: 'Izin lokasi ditolak. Izinkan lokasi pada browser.',
                2: 'Informasi lokasi tidak tersedia.',
                3: 'Waktu permintaan lokasi habis.'
            };

            alert(pesan[error.code] || 'Terjadi kesalahan lokasi.');
        },

        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0
        }
    );
}

// ==================================================
// 9. GEOCODING NOMINATIM
// ==================================================

async function cariAlamat() {
    const input = document.getElementById('addressInput');

    if (!input) {
        alert('Elemen addressInput tidak ditemukan.');
        return;
    }

    const alamat = input.value.trim();

    if (!alamat) {
        alert('Masukkan nama alamat atau tempat!');
        return;
    }

    try {
        const url =
            'https://nominatim.openstreetmap.org/search?format=jsonv2&q=' +
            encodeURIComponent(alamat) +
            '&limit=5&countrycodes=id';

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error('Layanan geocoding gagal.');
        }

        const hasil = await response.json();

        if (!hasil.length) {
            alert('Lokasi tidak ditemukan!');
            return;
        }

        const lokasi = hasil[0];
        const lat = parseFloat(lokasi.lat);
        const lon = parseFloat(lokasi.lon);

        map.setView([lat, lon], 16);

        if (markerGeocoding) {
            map.removeLayer(markerGeocoding);
        }

        markerGeocoding = L.marker([lat, lon]).addTo(map);

        markerGeocoding.bindPopup(`
            <b>HASIL GEOCODING</b><br>
            Nama tempat: ${amanHTML(lokasi.display_name)}<br>
            Latitude: ${lat}<br>
            Longitude: ${lon}
        `).openPopup();

    } catch (error) {
        console.error(error);
        alert('Gagal mencari alamat: ' + error.message);
    }
}

// ==================================================
// 10. DISTRIBUSI DATA GIS
// ==================================================

async function unduhDataGIS(jenis) {
    const status = document.getElementById('statusDistribusi');

    const daftarFile = {
        kecamatan: 'data/kecamatan.geojson',
        kelurahan: 'data/kelurahan.geojson',
        rumah_sakit: 'data/rumah_sakit.geojson',
        puskesmas: 'data/puskesmas.geojson',
        klinik: 'data/klinik.geojson'
    };

    try {
        if (status) {
            status.textContent = 'Menyiapkan data GIS...';
        }

        let data;
        let namaFile;

        if (jenis === 'eksternal') {
            if (
                !layerFasilitasEksternal ||
                !map.hasLayer(layerFasilitasEksternal)
            ) {
                await cariFasilitasOnline();
            }

            if (
                !layerFasilitasEksternal ||
                layerFasilitasEksternal.getLayers().length === 0
            ) {
                throw new Error('Data fasilitas online belum tersedia.');
            }

            data = layerFasilitasEksternal.toGeoJSON();
            namaFile = 'fasilitas_eksternal.geojson';

        } else {
            const alamat = daftarFile[jenis];

            if (!alamat) {
                throw new Error('Jenis data tidak ditemukan.');
            }

            data = await ambilGeoJSON(alamat);
            namaFile = jenis + '.geojson';
        }

        const blob = new Blob(
            [JSON.stringify(data, null, 2)],
            { type: 'application/geo+json' }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = namaFile;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);

        if (status) {
            status.textContent = 'Berhasil mengunduh ' + namaFile;
        }

    } catch (error) {
        console.error(error);

        if (status) {
            status.textContent = 'Gagal mengunduh: ' + error.message;
        }
    }
}

// ==================================================// 11. MENGAMBIL FASILITAS KESEHATAN ONLINE
// ==================================================

async function cariFasilitasOnline() {
    const status = document.getElementById('statusDistribusi');

    if (status) {
        status.textContent = 'Mengambil fasilitas kesehatan online...';
    }

    const query = `
        [out:json][timeout:25];
        (
            node["amenity"~"hospital|clinic|doctors"](-8.8,124.0,-7.8,125.2);
            way["amenity"~"hospital|clinic|doctors"](-8.8,124.0,-7.8,125.2);
            relation["amenity"~"hospital|clinic|doctors"](-8.8,124.0,-7.8,125.2);
        );
        out center;
    `;

    const server = [
        'https://overpass-api.de/api/interpreter',
        'https://overpass.private.coffee/api/interpreter',
        'https://overpass.kumi.systems/api/interpreter'
    ];

    let hasil = null;
    let errorTerakhir = null;

    for (const alamat of server) {
        const controller = new AbortController();

        const timeout = setTimeout(
            () => controller.abort(),
            25000
        );

        try {
            const response = await fetch(alamat, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8'
                },
                body: 'data=' + encodeURIComponent(query),
                signal: controller.signal
            });

            if (!response.ok) {
                throw new Error('HTTP ' + response.status);
            }

            hasil = await response.json();

            if (!Array.isArray(hasil.elements)) {
                throw new Error('Format data Overpass tidak valid.');
            }

            break;

        } catch (error) {
            errorTerakhir = error;

            console.warn(
                'Server Overpass gagal:',
                alamat,
                error.message
            );

        } finally {
            clearTimeout(timeout);
        }
    }

    if (!hasil) {
        const pesan = errorTerakhir
            ? errorTerakhir.message
            : 'Semua server tidak tersedia.';

        if (status) {
            status.textContent =
                'Gagal mengambil fasilitas online: ' + pesan;
        }

        throw new Error(pesan);
    }

    const features = hasil.elements.map(function(item) {
        const lat = Number(item.lat ?? item.center?.lat);
        const lon = Number(item.lon ?? item.center?.lon);

        if (
            !Number.isFinite(lat) ||
            !Number.isFinite(lon)
        ) {
            return null;
        }

        const jenis = item.tags?.amenity || '-';

        return {
            type: 'Feature',
            geometry: {
                type: 'Point',
                coordinates: [lon, lat]
            },
            properties: {
                id_osm: item.id,
                nama_fasilitas: item.tags?.name || 'Tidak diketahui',
                jenis_fasilitas: jenis,
                sumber: 'OpenStreetMap'
            }
        };
    }).filter(Boolean);

    if (layerFasilitasEksternal) {
        map.removeLayer(layerFasilitasEksternal);
    }

    const dataWilayah = await bacaDataP15('kelurahan');

    layerFasilitasEksternal = L.geoJSON({
        type: 'FeatureCollection',
        features: features
    }, {
        pointToLayer: function(feature, latlng) {
            return L.circleMarker(latlng, {
                radius: 7,
                color: '#6a1b9a',
                fillColor: '#ba68c8',
                fillOpacity: 0.9
            });
        },

        onEachFeature: function(feature, layer) {
            const latlng = layer.getLatLng();

            const informasi = buatInformasiFaskes(
                feature,
                latlng,
                feature.properties.jenis_fasilitas,
                dataWilayah
            );

            layer.bindPopup(
                buatPopupFaskes(informasi)
            );

            layer.bindTooltip(
                amanHTML(informasi.nama)
            );
        }
    }).addTo(map);

    if (status) {
        status.textContent =
            'Berhasil menemukan ' + features.length +
            ' fasilitas online.';
    }

    console.log('Fasilitas eksternal:', features);

    if (features.length > 0) {
        map.fitBounds(layerFasilitasEksternal.getBounds(), {
            padding: [30, 30]
        });
    }

    return layerFasilitasEksternal;
}

// ==================================================
// 12. RUTE PERJALANAN
// ==================================================

async function cariKoordinat(alamat) {
    const kataKunci =
        alamat + ', Kabupaten Alor, Nusa Tenggara Timur, Indonesia';

    const url =
        'https://nominatim.openstreetmap.org/search?format=jsonv2&q=' +
        encodeURIComponent(kataKunci) +
        '&limit=1&countrycodes=id';

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error('Layanan pencarian lokasi gagal.');
    }

    const hasil = await response.json();

    if (!hasil.length) {
        throw new Error('Lokasi tidak ditemukan: ' + alamat);
    }

    return {
        lat: parseFloat(hasil[0].lat),
        lon: parseFloat(hasil[0].lon),
        nama: hasil[0].display_name
    };
}

async function cariRute() {
    const awal = document.getElementById('lokasiAwal')?.value.trim();
    const tujuan = document.getElementById('lokasiTujuan')?.value.trim();

    const status = document.getElementById('statusRute');
    const hasil = document.getElementById('hasilRute');

    if (!awal || !tujuan) {
        alert('Masukkan lokasi awal dan lokasi tujuan!');
        return;
    }

    try {
        if (status) status.textContent = 'Mencari lokasi awal...';
        if (hasil) hasil.innerHTML = '';

        hapusRute();

        const koordinatAwal = await cariKoordinat(awal);

        if (status) status.textContent = 'Mencari lokasi tujuan...';

        await new Promise(resolve => setTimeout(resolve, 1100));

        const koordinatTujuan = await cariKoordinat(tujuan);

        if (status) {
            status.textContent = 'Menghitung rute perjalanan...';
        }

        const url =
            'https://router.project-osrm.org/route/v1/driving/' +
            koordinatAwal.lon + ',' + koordinatAwal.lat + ';' +
            koordinatTujuan.lon + ',' + koordinatTujuan.lat +
            '?overview=full&geometries=geojson';

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error('Layanan routing gagal dihubungi.');
        }

        const data = await response.json();

        if (data.code !== 'Ok' || !data.routes.length) {
            throw new Error('Rute perjalanan tidak ditemukan.');
        }

        const rute = data.routes[0];

        const jarak = (rute.distance / 1000).toFixed(2);
        const waktu = Math.round(rute.duration / 60);

        markerAwal = L.marker([
            koordinatAwal.lat,
            koordinatAwal.lon
        ]).addTo(layerRute);

        markerAwal.bindPopup(
            '<b>LOKASI AWAL</b><br>' +
            amanHTML(koordinatAwal.nama)
        );

        markerTujuan = L.marker([
            koordinatTujuan.lat,
            koordinatTujuan.lon
        ]).addTo(layerRute);

        markerTujuan.bindPopup(
            '<b>LOKASI TUJUAN</b><br>' +
            amanHTML(koordinatTujuan.nama)
        );

        garisRute = L.geoJSON(rute.geometry, {
            style: {
                color: '#1565c0',
                weight: 6,
                opacity: 0.85
            }
        }).addTo(layerRute);

        map.fitBounds(garisRute.getBounds(), {
            padding: [40, 40]
        });

        if (hasil) {
            hasil.innerHTML = `
                <hr>
                <b>HASIL RUTE PERJALANAN</b><br><br>
                <b>Lokasi Awal:</b><br>
                ${amanHTML(koordinatAwal.nama)}<br><br>
                <b>Lokasi Tujuan:</b><br>
                ${amanHTML(koordinatTujuan.nama)}<br><br>
                <b>Jarak:</b> ${jarak} km<br>
                <b>Estimasi Waktu:</b> ${waktu} menit<br>
                <b>Transportasi:</b> Mobil<br>
                <b>Sumber:</b> OSRM / OpenStreetMap
            `;
        }

        if (status) {
            status.textContent = 'Rute berhasil ditemukan!';
        }

    } catch (error) {
        console.error(error);

        if (status) {
            status.textContent = 'Gagal mencari rute: ' + error.message;
        }

        if (hasil) hasil.textContent = '';
    }
}

function hapusRute() {
    layerRute.clearLayers();

    markerAwal = null;
    markerTujuan = null;
    garisRute = null;

    tampilkanStatus('statusRute', 'Rute berhasil dihapus.');

    const hasil = document.getElementById('hasilRute');

    if (hasil) hasil.innerHTML = '';
}

// ==================================================
// 13. PERTEMUAN 15
// INTEGRASI DATA SPASIAL DAN NONSPASIAL
// ==================================================

const panelP15 = L.control({
    position: 'topleft'
});

panelP15.onAdd = function() {
    const div = L.DomUtil.create('div', 'panel-p15');

    div.style.background = '#ffffff';
    div.style.padding = '12px';
    div.style.width = '280px';
    div.style.maxHeight = '350px';
    div.style.overflowY = 'auto';
    div.style.border = '1px solid #777';
    div.style.borderRadius = '6px';
    div.style.boxShadow = '0 1px 5px rgba(0,0,0,0.3)';
    div.style.fontSize = '13px';

    div.innerHTML = `
        <strong>PERTEMUAN 15</strong>
        <hr>

        <label for="pilihDataP15">Pilih Data GIS:</label>

        <select id="pilihDataP15"
            style="width:100%;padding:6px;margin:6px 0;">
            <option value="kecamatan">Kecamatan</option>
            <option value="kelurahan">Kelurahan</option>
            <option value="rumah_sakit">Rumah Sakit</option>
            <option value="puskesmas">Puskesmas</option>
            <option value="klinik">Klinik</option>
        </select>

        <button id="tombolTabelP15"
            style="width:100%;padding:7px;margin-bottom:5px;">
            Tampilkan Tabel Atribut
        </button>

        <button id="tombolValidasiP15"
            style="width:100%;padding:7px;">
            Validasi Semua Data
        </button>

        <div id="hasilP15" style="margin-top:10px;">
            Pilih data untuk melihat tabel atribut.
        </div>
    `;

    L.DomEvent.disableClickPropagation(div);
    L.DomEvent.disableScrollPropagation(div);

    return div;
};

panelP15.addTo(map);

// MEMBACA DATA P15
async function bacaDataP15(jenis) {
    if (penyimpananDataP15[jenis]) {
        return penyimpananDataP15[jenis];
    }

    const sumber = sumberDataP15[jenis];

    if (!sumber) {
        throw new Error('Jenis data tidak tersedia.');
    }

    const data = await ambilGeoJSON(sumber.file);

    penyimpananDataP15[jenis] = data;

    return data;
}

// MENAMPILKAN TABEL ATRIBUT
async function tampilkanTabelAtributP15() {
    const pilihan = document.getElementById('pilihDataP15');
    const hasil = document.getElementById('hasilP15');

    if (!pilihan || !hasil) return;

    const jenis = pilihan.value;

    hasil.textContent = 'Sedang membaca data...';

    try {
        const data = await bacaDataP15(jenis);
        const fitur = data.features;

        if (fitur.length === 0) {
            hasil.textContent = 'Data tidak memiliki fitur.';
            return;
        }

        const kolom = new Set();

        fitur.forEach(function(item) {
            Object.keys(item.properties || {}).forEach(function(key) {
                kolom.add(key);
            });
        });

        const daftarKolom = Array.from(kolom);

        if (!daftarKolom.length) {
            hasil.textContent = 'Data tidak memiliki atribut.';
            return;
        }

        const tabel = document.createElement('table');

        tabel.style.width = '100%';
        tabel.style.borderCollapse = 'collapse';
        tabel.style.fontSize = '11px';

        const thead = document.createElement('thead');
        const trJudul = document.createElement('tr');

        ['No', ...daftarKolom].forEach(function(nama) {
            const th = document.createElement('th');

            th.textContent = nama;
            th.style.border = '1px solid #999';
            th.style.padding = '5px';
            th.style.background = '#e8eef5';

            trJudul.appendChild(th);
        });

        thead.appendChild(trJudul);
        tabel.appendChild(thead);

        const tbody = document.createElement('tbody');

        fitur.slice(0, 20).forEach(function(item, index) {
            const tr = document.createElement('tr');

            const tdNo = document.createElement('td');

            tdNo.textContent = index + 1;
            tdNo.style.border = '1px solid #999';
            tdNo.style.padding = '5px';

            tr.appendChild(tdNo);

            daftarKolom.forEach(function(nama) {
                const td = document.createElement('td');
                const nilai = item.properties?.[nama];

                td.textContent =
                    nilai === null || nilai === undefined
                    ? '-'
                    : String(nilai);

                td.style.border = '1px solid #999';
                td.style.padding = '5px';

                tr.appendChild(td);
            });

            tbody.appendChild(tr);
        });

        tabel.appendChild(tbody);

        hasil.innerHTML = '';        const judul = document.createElement('p');

        judul.textContent =
            sumberDataP15[jenis].nama +
            ' - Total fitur: ' + fitur.length;

        hasil.appendChild(judul);

        const pembungkus = document.createElement('div');

        pembungkus.style.overflowX = 'auto';
        pembungkus.appendChild(tabel);

        hasil.appendChild(pembungkus);

        if (fitur.length > 20) {
            const catatan = document.createElement('p');

            catatan.textContent =
                'Menampilkan 20 dari ' + fitur.length + ' data.';

            hasil.appendChild(catatan);
        }

    } catch (error) {
        hasil.textContent =
            'Gagal menampilkan tabel: ' + error.message;

        console.error(error);
    }
}

// VALIDASI KOORDINAT
function periksaKoordinatP15(koordinat) {
    if (!Array.isArray(koordinat)) {
        return false;
    }

    if (
        koordinat.length >= 2 &&
        typeof koordinat[0] === 'number' &&
        typeof koordinat[1] === 'number'
    ) {
        const lon = koordinat[0];
        const lat = koordinat[1];

        return (
            Number.isFinite(lon) &&
            Number.isFinite(lat) &&
            lon >= -180 && lon <= 180 &&
            lat >= -90 && lat <= 90
        );
    }

    return (
        koordinat.length > 0 &&
        koordinat.every(periksaKoordinatP15)
    );
}

// VALIDASI GEOJSON
function validasiGeoJSONP15(data) {
    const laporan = {
        total: 0,
        atributKosong: 0,
        geometriKosong: 0,
        koordinatTidakValid: 0,
        valid: 0
    };

    if (
        !data ||
        data.type !== 'FeatureCollection' ||
        !Array.isArray(data.features)
    ) {
        throw new Error('Format bukan GeoJSON FeatureCollection.');
    }

    data.features.forEach(function(fitur) {
        laporan.total++;

        if (
            !fitur.properties ||
            Object.keys(fitur.properties).length === 0
        ) {
            laporan.atributKosong++;
        }

        if (
            !fitur.geometry ||
            !fitur.geometry.coordinates ||
            !periksaKoordinatP15(fitur.geometry.coordinates)
        ) {
            if (!fitur.geometry) {
                laporan.geometriKosong++;
            } else {
                laporan.koordinatTidakValid++;
            }

            return;
        }

        if (
            fitur.properties &&
            Object.keys(fitur.properties).length > 0
        ) {
            laporan.valid++;
        }
    });

    return laporan;
}

// VALIDASI SEMUA FILE
async function validasiSemuaDataP15() {
    const hasil = document.getElementById('hasilP15');

    if (!hasil) return;

    hasil.textContent = 'Sedang memvalidasi semua data GIS...';

    let laporanHTML = `
        <strong>HASIL VALIDASI DATA GIS</strong>
        <hr>
    `;

    let semuaBerhasil = true;

    for (const jenis of Object.keys(sumberDataP15)) {
        try {
            const data = await bacaDataP15(jenis);
            const laporan = validasiGeoJSONP15(data);

            const bermasalah =
                laporan.atributKosong > 0 ||
                laporan.geometriKosong > 0 ||
                laporan.koordinatTidakValid > 0;

            if (bermasalah) {
                semuaBerhasil = false;
            }

            laporanHTML += `
                <div style="margin-bottom:10px;">
                    <b>${amanHTML(sumberDataP15[jenis].nama)}</b><br>
                    Total fitur: ${laporan.total}<br>
                    Data valid: ${laporan.valid}<br>
                    Atribut kosong: ${laporan.atributKosong}<br>
                    Geometri kosong: ${laporan.geometriKosong}<br>
                    Koordinat tidak valid:
                    ${laporan.koordinatTidakValid}<br>
                    Status:
                    <b style="color:${bermasalah ? 'red' : 'green'}">
                        ${bermasalah ? 'Perlu diperiksa' : 'Lulus'}
                    </b>
                </div>
                <hr>
            `;

        } catch (error) {
            semuaBerhasil = false;

            laporanHTML += `
                <div style="color:red;margin-bottom:10px;">
                    <b>${amanHTML(sumberDataP15[jenis].nama)}</b><br>
                    Gagal divalidasi: ${amanHTML(error.message)}
                </div>
                <hr>
            `;
        }
    }

    laporanHTML += `
        <strong style="color:${semuaBerhasil ? 'green' : 'red'}">
            ${semuaBerhasil
                ? 'Semua data lulus pemeriksaan dasar.'
                : 'Ada data yang perlu diperiksa kembali.'}
        </strong>
    `;

    hasil.innerHTML = laporanHTML;
}

// MENGHUBUNGKAN TOMBOL P15
const tombolTabelP15 = document.getElementById('tombolTabelP15');
const tombolValidasiP15 = document.getElementById('tombolValidasiP15');

if (tombolTabelP15) {
    tombolTabelP15.addEventListener(
        'click',
        tampilkanTabelAtributP15
    );
}

if (tombolValidasiP15) {
    tombolValidasiP15.addEventListener(
        'click',
        validasiSemuaDataP15
    );
}

// ==================================================
// 14. MENAMPILKAN TITIK TANAH LONGSOR KABUPATEN ALOR
// ==================================================

async function tampilkanLongsorAlor() {
    const hasil = document.getElementById('hasilLongsor');

    if (!layerLongsor) {
        layerLongsor = L.layerGroup().addTo(map);
    }

    // Hapus titik lama sebelum menampilkan ulang.
    layerLongsor.clearLayers();

    if (hasil) {
        hasil.textContent = 'Menyiapkan titik longsor Kabupaten Alor...';
    }

    try {
        // Ambil data longsor terbaru dari backend/data JSON; gunakan data bawaan jika file belum tersedia.
        try {
            const responseLongsor = await fetch('data/longsor.json');
            if (responseLongsor.ok) {
                const dataLongsor = await responseLongsor.json();
                if (Array.isArray(dataLongsor)) DATA_LONGSOR_ALOR = dataLongsor;
            }
        } catch (errorLongsor) {
            console.warn('Menggunakan data longsor bawaan:', errorLongsor);
        }

        // Membaca batas desa/kelurahan.
        const dataWilayah = await bacaDataP15('kelurahan');

        let jumlahTampil = 0;
        const daftarBerhasil = [];
        const daftarGagal = [];
        const semuaTitik = [];

        DATA_LONGSOR_ALOR.forEach(function(item) {
            let latitude = item.latitude;
            let longitude = item.longitude;
            let keteranganKoordinat = item.tipeKoordinat;

            // Jika koordinat kejadian tidak tersedia,
            // cari wilayah desa dari GeoJSON.
            if (
                latitude === null ||
                longitude === null
            ) {
                const wilayah = dataWilayah.features.find(function(feature) {
                    const p = feature.properties || {};

                    const namaDesa = normalisasiNama(
                        p.nama_kelurahan || p.nama_desa || p.desa
                    );

                    const namaKecamatan = normalisasiNama(
                        p.nama_kecamatan || p.kecamatan
                    );

                    return (
                        namaDesa === normalisasiNama(item.desa) &&
                        (
                            !item.kecamatan ||
                            namaKecamatan === normalisasiNama(item.kecamatan)
                        )
                    );
                });

                if (!wilayah) {
                    console.warn(
                        'Desa tidak ditemukan dalam GeoJSON:',
                        item.desa,
                        item.kecamatan
                    );

                    daftarGagal.push(item.desa);
                    return;
                }

                // Titik tengah bounding box wilayah desa.
                const batas = L.geoJSON(wilayah).getBounds();

                if (!batas.isValid()) {
                    daftarGagal.push(item.desa);
                    return;
                }

                const pusat = batas.getCenter();

                latitude = pusat.lat;
                longitude = pusat.lng;

                keteranganKoordinat =
                    'Perkiraan pusat wilayah desa berdasarkan GeoJSON';
            }

            // Membuat marker longsor.
            const marker = L.circleMarker(
                [latitude, longitude],
                {
                    radius: 11,
                    color: '#8b4513',
                    fillColor: '#ff5722',
                    fillOpacity: 0.95,
                    weight: 3
                }
            ).addTo(layerLongsor);

            marker.bindPopup(`
                <strong>INFORMASI TANAH LONGSOR</strong>
                <hr>
                ID: ${amanHTML(item.id)}<br>
                Desa: ${amanHTML(item.desa)}<br>
                Kecamatan: ${amanHTML(item.kecamatan)}<br>
                Tanggal kejadian: ${amanHTML(item.tanggal)}<br>
                Jenis: ${amanHTML(item.jenis)}<br>
                Penyebab: ${amanHTML(item.penyebab)}<br>
                Sumber: ${amanHTML(item.sumber)}
                <hr>
                Latitude: ${latitude.toFixed(6)}<br>
                Longitude: ${longitude.toFixed(6)}<br>
                <small>
                    ${amanHTML(keteranganKoordinat)}
                </small>
            `);

            marker.bindTooltip(
                'Titik Longsor - ' + amanHTML(item.desa)
            );

            semuaTitik.push([latitude, longitude]);

            daftarBerhasil.push({
                desa: item.desa,
                kecamatan: item.kecamatan,
                tanggal: item.tanggal,
                latitude: latitude,
                longitude: longitude,
                keterangan: keteranganKoordinat
            });

            jumlahTampil++;
        });

        if (jumlahTampil > 0) {
            // Zoom ke semua titik longsor.
            map.fitBounds(
                L.latLngBounds(semuaTitik),
                {
                    padding: [50, 50],
                    maxZoom: 13
                }
            );

            // Buka popup titik pertama.
            const markerPertama = layerLongsor.getLayers()[0];

            if (markerPertama) {
                markerPertama.openPopup();
            }
        }

        if (hasil) {
            hasil.innerHTML = `
                <strong>TANAH LONGSOR KABUPATEN ALOR</strong>
                <hr>
                Jumlah titik berhasil ditampilkan: ${jumlahTampil}
                <br><br>

                <strong>DAFTAR LOKASI:</strong>
                <ul>
                    ${daftarBerhasil.map(item => `
                        <li>
                            <b>${amanHTML(item.desa)}</b><br>
                            Kecamatan: ${amanHTML(item.kecamatan)}<br>
                            Tanggal: ${amanHTML(item.tanggal)}<br>
                            Koordinat: ${item.latitude.toFixed(6)},
                            ${item.longitude.toFixed(6)}<br>
                            <small>${amanHTML(item.keterangan)}</small>
                        </li>
                    `).join('')}
                </ul>

                ${
                    daftarGagal.length > 0
                    ? `
                        <hr>
                        <b>Desa yang tidak ditemukan dalam GeoJSON:</b>
                        ${daftarGagal.map(amanHTML).join(', ')}
                    `
                    : ''
                }

                <small>
                    Titik Kuneman menggunakan koordinat laporan.
                    Titik Welai Selatan merupakan perkiraan pusat wilayah
                    desa karena koordinat kejadian belum tersedia.
                </small>
            `;
        }

        console.log('Data longsor Kabupaten Alor:', daftarBerhasil);
        console.log('Jumlah titik longsor:', jumlahTampil);

    } catch (error) {
        console.error('Gagal menampilkan titik longsor:', error);

        if (hasil) {
            hasil.textContent =
                'Gagal menampilkan titik longsor: ' + error.message;
        }
    }
}

// Memastikan tombol HTML onclick dapat memanggil fungsi ini.
window.tampilkanLongsorAlor = tampilkanLongsorAlor;

// ==================================================
// 15. MENYESUAIKAN UKURAN PETA
// ==================================================

window.addEventListener('load', function() {
    setTimeout(function() {
        map.invalidateSize();
    }, 500);
});

// ==================================================
// 16. MENGHUBUNGKAN FUNGSI KE HTML
// ==================================================

window.cariWilayah = cariWilayah;
window.resetPeta = resetPeta;
window.lokasiSaya = lokasiSaya;
window.cariAlamat = cariAlamat;
window.unduhDataGIS = unduhDataGIS;
window.cariFasilitasOnline = cariFasilitasOnline;
window.cariRute = cariRute;
window.hapusRute = hapusRute;
window.tampilkanDataPendidikan = tampilkanDataPendidikan;

console.log('WEB GIS KABUPATEN ALOR BERHASIL DIMUAT.');
