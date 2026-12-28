//! LZ: the packing of HQR entries stored with method 1 or 2.
//!
//! Follows `docs/formats/lz.md` and was written from that description only.
//! A stream is groups of one flag byte (read from its lowest bit up) and up
//! to eight items: a set bit is a literal byte, a clear bit a two-byte
//! back-reference copied one byte at a time.

use crate::{DataError, Result, limits};

/// Unpacks `src` into exactly `size` bytes. `min_match` is 2 for method 1
/// and 3 for method 2.
///
/// # Errors
/// [`DataError::Truncated`] when the stream ends before `size` bytes are
/// produced, [`DataError::Invalid`] for a back-reference reaching before
/// the start of the output, [`DataError::TooLarge`] for a `size` above
/// [`limits::HQR_ENTRY_BYTES_MAX`].
pub fn expand(src: &[u8], size: usize, min_match: usize) -> Result<Vec<u8>> {
    let max = limits::HQR_ENTRY_BYTES_MAX as usize;
    if size > max {
        return Err(DataError::TooLarge {
            what: "lz unpacked size",
            value: size as u64,
            max: max as u64,
        });
    }
    let mut out = Vec::with_capacity(size);
    let mut at = 0usize;
    // Every group consumes at least its flag byte, so the stream length
    // bounds the number of groups.
    while out.len() < size {
        let flags = byte(src, at)?;
        at += 1;
        for bit in 0..8u32 {
            if out.len() >= size {
                break;
            }
            if (flags >> bit) & 1 == 1 {
                out.push(byte(src, at)?);
                at += 1;
            } else {
                let lo = byte(src, at)?;
                let hi = byte(src, at + 1)?;
                at += 2;
                let length = usize::from(lo & 0x0F) + min_match;
                let distance = ((usize::from(hi) << 4) | usize::from(lo >> 4)) + 1;
                copy_back(&mut out, distance, length, size)?;
            }
        }
    }
    debug_assert_eq!(out.len(), size, "lz output length");
    Ok(out)
}

/// The byte at `at`, or the error that names the missing byte.
fn byte(src: &[u8], at: usize) -> Result<u8> {
    src.get(at).copied().ok_or(DataError::Truncated {
        what: "lz stream",
        need: at + 1,
        have: src.len(),
    })
}

/// Copies `length` bytes from `distance` back, one at a time so that an
/// overlapping copy repeats the pattern it is writing, stopping at `size`.
fn copy_back(out: &mut Vec<u8>, distance: usize, length: usize, size: usize) -> Result<()> {
    if distance > out.len() {
        return Err(DataError::Invalid {
            what: "lz back-reference",
            value: distance as u64,
        });
    }
    for _ in 0..length {
        if out.len() >= size {
            break;
        }
        let b = out[out.len() - distance];
        out.push(b);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn overlapping_reference_repeats_a_pair() {
        let src = [0b0000_0011, b'a', b'b', 0x10, 0x00];
        assert_eq!(expand(&src, 4, 2).unwrap(), b"abab");
    }

    #[test]
    fn distance_one_repeats_a_byte() {
        let src = [0b0000_0001, b'x', 0x03, 0x00];
        assert_eq!(expand(&src, 6, 2).unwrap(), b"xxxxxx");
    }

    #[test]
    fn reference_into_empty_output_is_invalid() {
        let src = [0, 0x10, 0x00];
        assert!(matches!(
            expand(&src, 2, 2),
            Err(DataError::Invalid {
                what: "lz back-reference",
                value: 2
            })
        ));
    }

    #[test]
    fn short_stream_is_truncated() {
        let src = [0xFF, b'a'];
        assert!(matches!(
            expand(&src, 4, 2),
            Err(DataError::Truncated {
                what: "lz stream",
                need: 3,
                have: 2
            })
        ));
    }

    #[test]
    fn stops_mid_copy_and_ignores_the_rest() {
        // A length-17 copy cut off at size 3; the trailing junk is never read.
        let src = [0b0000_0001, b'z', 0x0F, 0x00, 0xEE];
        assert_eq!(expand(&src, 3, 2).unwrap(), b"zzz");
    }

    #[test]
    fn empty_output_reads_nothing() {
        assert_eq!(expand(&[], 0, 3).unwrap(), b"");
    }
}
