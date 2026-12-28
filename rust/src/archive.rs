//! The archive reader, with the same rules as `archive.blood`.

use crate::{limits, lz};

#[derive(Clone, Copy)]
pub struct Entry {
    pub offset: usize,
    pub unpacked_size: usize,
    pub stored_size: usize,
    pub method: u16,
}

pub enum Slot {
    Empty,
    End,
    Entry(Entry),
}

pub struct Archive {
    pub data: Vec<u8>,
    pub slots: Vec<Slot>,
}

const HEADER: usize = 10;

fn u32_at(data: &[u8], at: usize) -> Option<usize> {
    let b = data.get(at..at + 4)?;
    Some(u32::from_le_bytes(b.try_into().ok()?) as usize)
}

impl Entry {
    fn body_size(&self) -> usize {
        if self.method == 0 { self.unpacked_size } else { self.stored_size }
    }
}

impl Archive {
    pub fn parse(data: Vec<u8>) -> Result<Self, String> {
        let len = data.len();
        if len > limits::ARCHIVE_BYTES_MAX {
            return Err("archive too long".into());
        }
        let first = u32_at(&data, 0).ok_or("no offset table")?;
        let count = first / 4;
        if count == 0 || count > limits::SLOTS_MAX || count * 4 > len {
            return Err(format!("bad slot count {count}"));
        }
        let mut slots = Vec::with_capacity(count);
        for slot in 0..count {
            slots.push(read_slot(&data, count * 4, slot)?);
        }
        Ok(Self { data, slots })
    }

    pub fn body(&self, e: &Entry) -> &[u8] {
        let start = e.offset + HEADER;
        &self.data[start..start + e.body_size()]
    }

    pub fn get(&self, slot: usize) -> Result<Vec<u8>, String> {
        let Some(Slot::Entry(e)) = self.slots.get(slot) else {
            return Err(format!("slot {slot}: no entry"));
        };
        if e.method > 2 || e.unpacked_size > limits::HQR_ENTRY_BYTES_MAX as usize {
            return Err(format!("slot {slot}: bad method or size"));
        }
        if e.method == 0 {
            return Ok(self.body(e).to_vec());
        }
        lz::expand(self.body(e), e.unpacked_size, usize::from(e.method) + 1)
            .map_err(|f| format!("slot {slot}: {f:?}"))
    }
}

fn read_slot(data: &[u8], table_end: usize, slot: usize) -> Result<Slot, String> {
    let offset = u32_at(data, slot * 4).ok_or("offset table cut short")?;
    if offset == 0 {
        return Ok(Slot::Empty);
    }
    if offset == data.len() {
        return Ok(Slot::End);
    }
    if offset < table_end || offset + HEADER > data.len() {
        return Err(format!("slot {slot}: bad offset {offset}"));
    }
    let entry = Entry {
        offset,
        unpacked_size: u32_at(data, offset).ok_or("header cut short")?,
        stored_size: u32_at(data, offset + 4).ok_or("header cut short")?,
        method: u16::from_le_bytes([data[offset + 8], data[offset + 9]]),
    };
    if offset + HEADER + entry.body_size() > data.len() {
        return Err(format!("slot {slot}: entry past the end"));
    }
    Ok(Slot::Entry(entry))
}
