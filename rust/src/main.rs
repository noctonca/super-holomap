//! The Rust rival: `dump`, `bench` and `fuzz` as in `main.blood`.
//! `lz.rs` is copied unchanged from opar at 89e4cc3 (MIT OR Apache-2.0).

mod archive;
mod lz;

use archive::{Archive, Slot};
use std::{hint::black_box, io::Write, time::Instant};

pub mod limits {
    pub const HQR_ENTRY_BYTES_MAX: u32 = 16 * 1024 * 1024;
    pub const ARCHIVE_BYTES_MAX: usize = 256 * 1024 * 1024;
    pub const SLOTS_MAX: usize = 65_536;
}

/// What `lz.rs` expects of the crate around it.
#[derive(Debug)]
#[allow(dead_code)]
pub enum DataError {
    Truncated { what: &'static str, need: usize, have: usize },
    Invalid { what: &'static str, value: u64 },
    TooLarge { what: &'static str, value: u64, max: u64 },
}
pub type Result<T> = std::result::Result<T, DataError>;

fn open(path: &str) -> Archive {
    let data = std::fs::read(path).expect(path);
    Archive::parse(data).expect(path)
}

fn dump(paths: &[String]) {
    let mut out = std::io::stdout().lock();
    for path in paths {
        let a = open(path);
        for (i, s) in a.slots.iter().enumerate() {
            if let Slot::Entry(_) = s {
                let data = a.get(i).expect(path);
                out.write_all(&(i as u32).to_le_bytes()).unwrap();
                out.write_all(&(data.len() as u32).to_le_bytes()).unwrap();
                out.write_all(&data).unwrap();
            }
        }
    }
}

fn bench(rounds: u32, paths: &[String]) {
    let archives: Vec<Archive> = paths.iter().map(|p| open(p)).collect();
    let packed = || {
        archives.iter().flat_map(|a| {
            a.slots.iter().filter_map(move |s| match s {
                Slot::Entry(e) if e.method != 0 => Some((a, e)),
                _ => None,
            })
        })
    };
    println!("bytes {}", packed().map(|(_, e)| e.unpacked_size).sum::<usize>());
    for _ in 0..rounds {
        let start = Instant::now();
        let mut sum = 0u64;
        for (a, e) in packed() {
            let data = lz::expand(a.body(e), e.unpacked_size, usize::from(e.method) + 1).unwrap();
            sum += u64::from(*black_box(&data).last().unwrap_or(&0));
        }
        println!("ns {} sum {sum}", start.elapsed().as_nanos());
    }
}

fn next(state: &mut u64) -> u64 {
    *state = state.wrapping_add(0x9E37_79B9_7F4A_7C15);
    let mut z = *state;
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    z ^ (z >> 31)
}

fn mix(h: u64, data: &[u8]) -> u64 {
    data.iter().fold(h, |h, b| (h ^ u64::from(*b)).wrapping_mul(1_099_511_628_211))
}

fn damage(whole: &[u8], state: &mut u64) -> Vec<u8> {
    let len = whole.len() as u64;
    if next(state) % 4 == 0 {
        return whole[..(next(state) % len) as usize].to_vec();
    }
    let mut data = whole.to_vec();
    for _ in 0..next(state) % 8 + 1 {
        let near = next(state) % 2 == 0;
        let span = if near { len.min(1024) } else { len };
        let at = (next(state) % span) as usize;
        data[at] ^= 1 << (next(state) % 8);
    }
    data
}

fn fuzz(cases: u64, path: &str) {
    let whole = std::fs::read(path).expect(path);
    let (mut state, mut digest) = (1u64, 14_695_981_039_346_656_037u64);
    let (mut refused, mut good, mut bad) = (0u64, 0u64, 0u64);
    for _ in 0..cases {
        let Ok(a) = Archive::parse(damage(&whole, &mut state)) else {
            refused += 1;
            digest = mix(digest, &[1]);
            continue;
        };
        for i in 0..a.slots.len() {
            if let Ok(data) = a.get(i) {
                good += 1;
                digest = mix(mix(digest, &[2]), &data);
            } else {
                bad += 1;
                digest = mix(digest, &[3]);
            }
        }
    }
    println!("cases {cases} refused {refused} unpacked {good} not-unpacked {bad} digest {digest}");
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("dump") => dump(&args[1..]),
        Some("bench") => bench(args[1].parse().unwrap(), &args[2..]),
        Some("fuzz") => fuzz(args[1].parse().unwrap(), &args[2]),
        _ => panic!("usage: dump FILE... | bench ROUNDS FILE... | fuzz CASES FILE"),
    }
}
