/*    Copyright 2021 Google LLC
 *
 *   Licensed under the Apache License, Version 2.0 (the "License");
 *   you may not use this file except in compliance with the License.
 *   You may obtain a copy of the License at
 *
 *       http://www.apache.org/licenses/LICENSE-2.0

 *   Unless required by applicable law or agreed to in writing, software
 *   distributed under the License is distributed on an "AS IS" BASIS,
 *   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 *   See the License for the specific language governing permissions and
 *   limitations under the License.
 */

#include <cstdint>
#include <string_view>
#include <vector>

#include <re2/re2.h>

namespace {

re2::RE2::Options options(int flags) {
  re2::RE2::Options result;
  result.set_log_errors(false);
  result.set_case_sensitive(!(flags & 1));
  result.set_dot_nl(flags & 2);
  return result;
}

struct Pattern {
  Pattern(std::string_view pattern, int flags) : re(pattern, options(flags)) {}

  re2::RE2 re;
  std::vector<std::string_view> matches;
  std::vector<int32_t> offsets;
};

}  // namespace

extern "C" {

Pattern* re2_compile(const char* source, size_t size, int flags) {
  return new Pattern(std::string_view(source, size), flags);
}

void re2_delete(Pattern* pattern) {
  delete pattern;
}

const char* re2_error(const Pattern* pattern) {
  return pattern->re.ok() ? nullptr : pattern->re.error().c_str();
}

int re2_group_count(const Pattern* pattern) {
  return pattern->re.NumberOfCapturingGroups();
}

const char* re2_group_name(const Pattern* pattern, int index) {
  const auto& names = pattern->re.CapturingGroupNames();
  auto it = names.find(index);
  return it == names.end() ? nullptr : it->second.c_str();
}

bool re2_test(const Pattern* pattern, const char* input, size_t size) {
  return pattern->re.Match(std::string_view(input, size), 0, size,
                           re2::RE2::UNANCHORED, nullptr, 0);
}

// Each pair holds start and end byte offsets. An unmatched capture is [-1, -1].
const int32_t* re2_match(Pattern* pattern, const char* input, size_t size,
                         size_t start, bool anchored, bool captures) {
  const auto count = captures ? 1 + pattern->re.NumberOfCapturingGroups() : 1;
  pattern->matches.resize(count);
  if (!pattern->re.Match(std::string_view(input, size), start, size,
                         anchored ? re2::RE2::ANCHOR_START : re2::RE2::UNANCHORED,
                         pattern->matches.data(), count)) {
    return nullptr;
  }

  pattern->offsets.resize(2 * count);
  for (int i = 0; i < count; ++i) {
    const auto match = pattern->matches[i];
    const auto offset = match.data() ? static_cast<int32_t>(match.data() - input) : -1;
    pattern->offsets[2 * i] = offset;
    pattern->offsets[2 * i + 1] =
        offset == -1 ? -1 : offset + static_cast<int32_t>(match.size());
  }
  return pattern->offsets.data();
}

}  // extern "C"
